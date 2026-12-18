import { useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import type { ColumnDef } from "@tanstack/react-table"
import { Plus, Users } from "lucide-react"
import { DataTable } from "@/components/shared/data-table"
import { EmptyState } from "@/components/shared/empty-state"
import { FilterBar } from "@/components/shared/filter-bar"
import { MoneyDisplay } from "@/components/shared/money-display"
import { PageHeader } from "@/components/shared/page-header"
import { ResourceCard } from "@/components/shared/resource-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { adminApi } from "@/lib/sdk"
import type { AdminCustomer } from "@/lib/types"

export function CustomersPage() {
  const navigate = useNavigate()
  const [search, setSearch] = useState("")
  const [activeTab, setActiveTab] = useState("all")

  const { data: customers = [], isLoading } = useQuery({
    queryKey: ["customers"],
    queryFn: () => adminApi.listCustomers(),
  })

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return customers.filter((c) => {
      if (activeTab === "registered" && !c.has_account) return false
      if (activeTab === "guest" && c.has_account) return false
      if (!q) return true
      const name = `${c.first_name ?? ""} ${c.last_name ?? ""}`.toLowerCase()
      return (
        name.includes(q) ||
        c.email.toLowerCase().includes(q) ||
        (c.phone ?? "").toLowerCase().includes(q)
      )
    })
  }, [customers, activeTab, search])

  const columns: ColumnDef<AdminCustomer, unknown>[] = [
    {
      id: "name",
      header: "Cliente",
      cell: ({ row }) => {
        const c = row.original
        const name = [c.first_name, c.last_name].filter(Boolean).join(" ")
        return (
          <div>
            <p className="font-medium text-fg-base">{name || c.email}</p>
            <p className="text-[11px] text-fg-muted">{c.email}</p>
          </div>
        )
      },
    },
    {
      id: "account",
      header: "Conta",
      cell: ({ row }) => (
        <StatusBadge
          status={row.original.has_account ? "active" : "draft"}
          label={row.original.has_account ? "Registado" : "Convidado"}
        />
      ),
    },
    {
      id: "location",
      header: "Localização",
      cell: ({ row }) => {
        const addr = row.original.addresses?.[0]
        return (
          <span className="text-[12px] text-fg-subtle">
            {addr ? `${addr.city}, ${addr.country_code.toUpperCase()}` : "—"}
          </span>
        )
      },
    },
    {
      accessorKey: "orders_count",
      header: "Pedidos",
      cell: ({ row }) => (
        <span className="tabular-nums text-fg-subtle">
          {row.original.orders_count ?? 0} pedidos
        </span>
      ),
    },
    {
      accessorKey: "total_spent",
      header: () => <div className="text-right">Total gasto</div>,
      cell: ({ row }) => (
        <div className="text-right font-medium">
          <MoneyDisplay
            amount={row.original.total_spent ?? 0}
            currencyCode="aoa"
          />
        </div>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Clientes"
        icon={<Users className="h-4 w-4" strokeWidth={1.75} />}
        primaryAction={{
          label: "Adicionar cliente",
          href: "/clientes/novo",
          icon: <Plus className="h-3.5 w-3.5" />,
        }}
      />

      <ResourceCard noPadding>
        <FilterBar
          tabs={[
            { id: "all", label: "Todos", count: customers.length },
            {
              id: "registered",
              label: "Com conta",
              count: customers.filter((c) => c.has_account).length,
            },
            {
              id: "guest",
              label: "Convidados",
              count: customers.filter((c) => !c.has_account).length,
            },
          ]}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Pesquisar por nome, email ou telefone..."
        />

        <DataTable
          data={filtered}
          columns={columns}
          loading={isLoading}
          enableSelection
          getRowId={(r) => r.id}
          onRowClick={(c) => navigate(`/clientes/${c.id}`)}
          emptyContent={
            <EmptyState
              icon={<Users className="h-5 w-5" />}
              title="Os seus clientes aparecem aqui"
              description="Registe clientes manualmente ou receba perfis automaticamente quando comprarem na loja."
              actionLabel="Adicionar cliente"
              actionHref="/clientes/novo"
            />
          }
        />
      </ResourceCard>
    </div>
  )
}
