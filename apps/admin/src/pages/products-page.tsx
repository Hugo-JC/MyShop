import { useMemo, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { ColumnDef } from "@tanstack/react-table"
import { Download, Image as ImageIcon, Package, Plus } from "lucide-react"
import { toast } from "sonner"
import { ConfirmDialog } from "@/components/shared/confirm-dialog"
import { DataTable, type BulkAction } from "@/components/shared/data-table"
import { EmptyState } from "@/components/shared/empty-state"
import { FilterBar } from "@/components/shared/filter-bar"
import { MoneyDisplay } from "@/components/shared/money-display"
import { PageHeader } from "@/components/shared/page-header"
import { ResourceCard } from "@/components/shared/resource-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { Button } from "@/components/ui/button"
import { adminApi } from "@/lib/sdk"
import type { AdminProduct } from "@/lib/types"

export function ProductsPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const [activeTab, setActiveTab] = useState("all")
  const [search, setSearch] = useState("")
  const [sort, setSort] = useState("newest")
  const [deleteTargets, setDeleteTargets] = useState<AdminProduct[]>([])

  const { data: products = [], isLoading } = useQuery({
    queryKey: ["products"],
    queryFn: () => adminApi.listProducts(),
  })

  const bulkStatusMutation = useMutation({
    mutationFn: async ({
      ids,
      status,
    }: {
      ids: string[]
      status: "published" | "draft"
    }) => {
      await Promise.all(
        ids.map((id) => adminApi.updateProduct(id, { status }))
      )
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["products"] })
      toast.success("Estado dos produtos atualizado.")
    },
    onError: () => toast.error("Falha ao atualizar os produtos."),
  })

  const deleteMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      await Promise.all(ids.map((id) => adminApi.deleteProduct(id)))
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["products"] })
      queryClient.invalidateQueries({ queryKey: ["mystore-overview"] })
      setDeleteTargets([])
      toast.success("Produto(s) eliminado(s).")
    },
    onError: () => toast.error("Não foi possível eliminar os produtos."),
  })

  const counts = useMemo(() => {
    const active = products.filter((p) => p.status === "published").length
    const draft = products.filter((p) => p.status === "draft").length
    return { all: products.length, active, draft }
  }, [products])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = products.filter((p) => {
      if (activeTab === "published" && p.status !== "published") return false
      if (activeTab === "draft" && p.status !== "draft") return false
      if (!q) return true
      return (
        p.title.toLowerCase().includes(q) ||
        p.handle.toLowerCase().includes(q) ||
        p.variants.some((v) => v.sku?.toLowerCase().includes(q))
      )
    })

    return [...list].sort((a, b) => {
      if (sort === "title_asc") return a.title.localeCompare(b.title)
      if (sort === "title_desc") return b.title.localeCompare(a.title)
      return (
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      )
    })
  }, [products, activeTab, search, sort])

  const handleExportCsv = () => {
    const headers = ["ID", "Título", "Handle", "Status", "Variantes", "Preço AOA"]
    const rows = filtered.map((p) => {
      const basePrice =
        p.variants[0]?.prices.find((pr) => pr.currency_code === "aoa")?.amount ??
        p.variants[0]?.prices[0]?.amount ??
        0
      return [
        p.id,
        `"${p.title.replace(/"/g, '""')}"`,
        p.handle,
        p.status,
        String(p.variants.length),
        String(basePrice),
      ].join(",")
    })
    const blob = new Blob([[headers.join(","), ...rows].join("\n")], {
      type: "text/csv;charset=utf-8;",
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = "produtos-myshop.csv"
    link.click()
    URL.revokeObjectURL(url)
    toast.success("Exportação CSV concluída.")
  }

  const columns: ColumnDef<AdminProduct, unknown>[] = [
    {
      accessorKey: "title",
      header: "Produto",
      cell: ({ row }) => {
        const p = row.original
        const thumb = p.thumbnail || p.images?.[0]?.url
        return (
          <div className="flex items-center gap-3 min-w-[220px]">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border-base bg-surface-subtle">
              {thumb ? (
                <img
                  src={thumb}
                  alt={p.title}
                  className="h-full w-full object-cover"
                />
              ) : (
                <ImageIcon className="h-4 w-4 text-fg-muted" />
              )}
            </div>
            <div className="min-w-0">
              <p className="truncate font-medium text-fg-base">{p.title}</p>
              <p className="truncate text-[11px] text-fg-muted">/{p.handle}</p>
            </div>
          </div>
        )
      },
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
    },
    {
      id: "inventory",
      header: "Estoque",
      cell: ({ row }) => {
        const totalStock = row.original.variants.reduce(
          (sum, v) => sum + (v.inventory_quantity ?? 0),
          0
        )
        const varCount = row.original.variants.length
        return (
          <span
            className={
              totalStock <= 5
                ? "text-[#8E1F0B] font-medium tabular-nums"
                : "text-fg-base tabular-nums"
            }
          >
            {totalStock} em estoque{" "}
            <span className="text-fg-muted font-normal">
              · {varCount} {varCount === 1 ? "variante" : "variantes"}
            </span>
          </span>
        )
      },
    },
    {
      id: "category",
      header: "Categoria / Coleção",
      cell: ({ row }) => {
        const p = row.original
        return (
          <span className="text-[12px] text-fg-subtle">
            {p.categories?.[0]?.name || p.collection?.title || "—"}
          </span>
        )
      },
    },
    {
      id: "price",
      header: () => <div className="text-right">Preço base</div>,
      cell: ({ row }) => {
        const prices = row.original.variants[0]?.prices ?? []
        const aoa = prices.find((p) => p.currency_code.toLowerCase() === "aoa")
        const chosen = aoa ?? prices[0]
        return (
          <div className="text-right font-medium">
            {chosen ? (
              <MoneyDisplay
                amount={chosen.amount}
                currencyCode={chosen.currency_code}
              />
            ) : (
              "—"
            )}
          </div>
        )
      },
    },
  ]

  const bulkActions: BulkAction<AdminProduct>[] = [
    {
      label: "Definir como ativo",
      onAction: (rows, clear) => {
        bulkStatusMutation.mutate(
          { ids: rows.map((r) => r.id), status: "published" },
          { onSuccess: clear }
        )
      },
    },
    {
      label: "Definir como rascunho",
      onAction: (rows, clear) => {
        bulkStatusMutation.mutate(
          { ids: rows.map((r) => r.id), status: "draft" },
          { onSuccess: clear }
        )
      },
    },
    {
      label: "Eliminar",
      variant: "outlineDanger",
      onAction: (rows) => setDeleteTargets(rows),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Produtos"
        icon={<Package className="h-4 w-4" strokeWidth={1.75} />}
        actions={
          <Button type="button" variant="secondary" onClick={handleExportCsv}>
            <Download className="h-3.5 w-3.5" />
            Exportar
          </Button>
        }
        primaryAction={{
          label: "Adicionar produto",
          href: "/produtos/novo",
          icon: <Plus className="h-3.5 w-3.5" />,
        }}
      />

      <ResourceCard noPadding>
        <FilterBar
          tabs={[
            { id: "all", label: "Todos", count: counts.all },
            { id: "published", label: "Ativos", count: counts.active },
            { id: "draft", label: "Rascunhos", count: counts.draft },
          ]}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Pesquisar por título ou SKU..."
          sortOptions={[
            { id: "newest", label: "Mais recentes" },
            { id: "title_asc", label: "Título (A–Z)" },
            { id: "title_desc", label: "Título (Z–A)" },
          ]}
          activeSort={sort}
          onSortChange={setSort}
        />

        <DataTable
          data={filtered}
          columns={columns}
          loading={isLoading}
          enableSelection
          bulkActions={bulkActions}
          getRowId={(r) => r.id}
          onRowClick={(product) => navigate(`/produtos/${product.id}`)}
          emptyContent={
            <EmptyState
              icon={<Package className="h-5 w-5" />}
              title="Adicione os seus produtos"
              description="Comece por criar o primeiro item do catálogo com preço em Kz, fotografias e controlo de estoque."
              actionLabel="Adicionar produto"
              actionHref="/produtos/novo"
              secondaryAction={
                search || activeTab !== "all" ? (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      setSearch("")
                      setActiveTab("all")
                    }}
                  >
                    Limpar filtros
                  </Button>
                ) : (
                  <Button type="button" variant="secondary" asChild>
                    <Link to="/colecoes">Ver coleções</Link>
                  </Button>
                )
              }
            />
          }
        />
      </ResourceCard>

      <ConfirmDialog
        open={deleteTargets.length > 0}
        onOpenChange={(open) => {
          if (!open) setDeleteTargets([])
        }}
        title={`Eliminar ${deleteTargets.length} ${deleteTargets.length === 1 ? "produto" : "produtos"}?`}
        description="Esta ação remove o produto e as respetivas variantes do catálogo."
        confirmLabel="Eliminar"
        destructive
        loading={deleteMutation.isPending}
        onConfirm={() =>
          deleteMutation.mutate(deleteTargets.map((t) => t.id))
        }
      />
    </div>
  )
}
