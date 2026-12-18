import { useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import type { ColumnDef } from "@tanstack/react-table"
import { Download, Plus, ShoppingBag } from "lucide-react"
import { toast } from "sonner"
import { DataTable } from "@/components/shared/data-table"
import { EmptyState } from "@/components/shared/empty-state"
import { FilterBar } from "@/components/shared/filter-bar"
import { MoneyDisplay } from "@/components/shared/money-display"
import { PageHeader } from "@/components/shared/page-header"
import { ResourceCard } from "@/components/shared/resource-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { Button } from "@/components/ui/button"
import { adminApi } from "@/lib/sdk"
import type { AdminOrder } from "@/lib/types"
import { formatDate } from "@/lib/utils"

export function OrdersPage() {
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState("all")
  const [search, setSearch] = useState("")
  const [sort, setSort] = useState("newest")

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ["orders"],
    queryFn: () => adminApi.listOrders(),
  })

  const counts = useMemo(() => {
    return {
      all: orders.length,
      unfulfilled: orders.filter(
        (o) =>
          o.status !== "canceled" && o.fulfillment_status === "not_fulfilled"
      ).length,
      unpaid: orders.filter(
        (o) => o.status !== "canceled" && o.payment_status !== "captured"
      ).length,
      open: orders.filter((o) => o.status === "pending").length,
      canceled: orders.filter((o) => o.status === "canceled").length,
    }
  }, [orders])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = orders.filter((o) => {
      if (
        activeTab === "unfulfilled" &&
        (o.status === "canceled" || o.fulfillment_status !== "not_fulfilled")
      ) {
        return false
      }
      if (
        activeTab === "unpaid" &&
        (o.status === "canceled" || o.payment_status === "captured")
      ) {
        return false
      }
      if (activeTab === "open" && o.status !== "pending") return false
      if (activeTab === "canceled" && o.status !== "canceled") return false

      if (!q) return true
      const fullName = `${o.customer?.first_name ?? ""} ${o.customer?.last_name ?? ""}`.toLowerCase()
      return (
        String(o.display_id).includes(q) ||
        o.email.toLowerCase().includes(q) ||
        fullName.includes(q)
      )
    })

    return [...list].sort((a, b) => {
      if (sort === "total_desc") return b.total - a.total
      if (sort === "total_asc") return a.total - b.total
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    })
  }, [orders, activeTab, search, sort])

  const handleExport = () => {
    const headers = ["Pedido", "Data", "Cliente", "Pagamento", "Envio", "Total"]
    const rows = filtered.map((o) =>
      [
        `#${o.display_id}`,
        o.created_at,
        o.email,
        o.payment_status,
        o.fulfillment_status,
        `${o.total} ${o.currency_code.toUpperCase()}`,
      ].join(",")
    )
    const blob = new Blob([[headers.join(","), ...rows].join("\n")], {
      type: "text/csv;charset=utf-8;",
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = "pedidos-myshop.csv"
    a.click()
    URL.revokeObjectURL(url)
    toast.success("Lista de pedidos exportada em CSV.")
  }

  const columns: ColumnDef<AdminOrder, unknown>[] = [
    {
      accessorKey: "display_id",
      header: "Pedido",
      cell: ({ row }) => (
        <span className="font-semibold text-fg-base tabular-nums">
          #{row.original.display_id}
        </span>
      ),
    },
    {
      accessorKey: "created_at",
      header: "Data",
      cell: ({ row }) => (
        <span className="text-[12px] text-fg-subtle whitespace-nowrap">
          {formatDate(row.original.created_at)}
        </span>
      ),
    },
    {
      id: "customer",
      header: "Cliente",
      cell: ({ row }) => {
        const o = row.original
        const name = [o.customer?.first_name, o.customer?.last_name]
          .filter(Boolean)
          .join(" ")
        return (
          <div>
            <p className="font-medium text-fg-base">{name || o.email}</p>
            {name ? (
              <p className="text-[11px] text-fg-muted">{o.email}</p>
            ) : null}
          </div>
        )
      },
    },
    {
      id: "channel",
      header: "Canal",
      cell: ({ row }) => (
        <span className="text-[12px] text-fg-subtle">
          {row.original.sales_channel?.name || "Loja Virtual"}
        </span>
      ),
    },
    {
      accessorKey: "payment_status",
      header: "Pagamento",
      cell: ({ row }) => <StatusBadge status={row.original.payment_status} />,
    },
    {
      accessorKey: "fulfillment_status",
      header: "Processamento",
      cell: ({ row }) => (
        <StatusBadge status={row.original.fulfillment_status} />
      ),
    },
    {
      id: "items",
      header: "Itens",
      cell: ({ row }) => {
        const count = row.original.items.reduce((s, i) => s + i.quantity, 0)
        return (
          <span className="tabular-nums text-[12px] text-fg-subtle">
            {count} {count === 1 ? "item" : "itens"}
          </span>
        )
      },
    },
    {
      accessorKey: "total",
      header: () => <div className="text-right">Total</div>,
      cell: ({ row }) => (
        <div className="text-right font-medium">
          <MoneyDisplay
            amount={row.original.total}
            currencyCode={row.original.currency_code}
          />
        </div>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Pedidos"
        icon={<ShoppingBag className="h-4 w-4" strokeWidth={1.75} />}
        actions={
          <Button type="button" variant="secondary" onClick={handleExport}>
            <Download className="h-3.5 w-3.5" />
            Exportar
          </Button>
        }
        primaryAction={{
          label: "Criar pedido",
          href: "/rascunhos?novo=1",
          icon: <Plus className="h-3.5 w-3.5" />,
        }}
      />

      <ResourceCard noPadding>
        <FilterBar
          tabs={[
            { id: "all", label: "Todos", count: counts.all },
            { id: "unfulfilled", label: "Por enviar", count: counts.unfulfilled },
            { id: "unpaid", label: "Por pagar", count: counts.unpaid },
            { id: "open", label: "Em aberto", count: counts.open },
            { id: "canceled", label: "Cancelados", count: counts.canceled },
          ]}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Pesquisar #pedido, cliente ou email..."
          sortOptions={[
            { id: "newest", label: "Mais recentes" },
            { id: "total_desc", label: "Maior valor" },
            { id: "total_asc", label: "Menor valor" },
          ]}
          activeSort={sort}
          onSortChange={setSort}
        />

        <DataTable
          data={filtered}
          columns={columns}
          loading={isLoading}
          enableSelection
          getRowId={(r) => r.id}
          onRowClick={(order) => navigate(`/pedidos/${order.id}`)}
          emptyContent={
            <EmptyState
              icon={<ShoppingBag className="h-5 w-5" />}
              title="Os seus pedidos aparecerão aqui"
              description="Assim que os clientes finalizarem compras ou converter um rascunho, poderá acompanhar pagamentos e envios."
              actionLabel="Criar pedido manual"
              actionHref="/rascunhos?novo=1"
            />
          }
        />
      </ResourceCard>
    </div>
  )
}
