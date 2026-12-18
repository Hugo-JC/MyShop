import { useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { ColumnDef } from "@tanstack/react-table"
import { FolderKanban, Plus } from "lucide-react"
import { toast } from "sonner"
import { ConfirmDialog } from "@/components/shared/confirm-dialog"
import { DataTable, type BulkAction } from "@/components/shared/data-table"
import { EmptyState } from "@/components/shared/empty-state"
import { FilterBar } from "@/components/shared/filter-bar"
import { PageHeader } from "@/components/shared/page-header"
import { ResourceCard } from "@/components/shared/resource-card"
import { adminApi } from "@/lib/sdk"
import type { AdminCollection } from "@/lib/types"
import { formatShortDate } from "@/lib/utils"

export function CollectionsPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [search, setSearch] = useState("")
  const [deleteTargets, setDeleteTargets] = useState<AdminCollection[]>([])

  const { data: collections = [], isLoading } = useQuery({
    queryKey: ["collections"],
    queryFn: () => adminApi.listCollections(),
  })

  const deleteMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      await Promise.all(ids.map((id) => adminApi.deleteCollection(id)))
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["collections"] })
      setDeleteTargets([])
      toast.success("Coleção(ões) eliminada(s).")
    },
    onError: () => toast.error("Não foi possível eliminar a coleção."),
  })

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return collections
    return collections.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.handle.toLowerCase().includes(q)
    )
  }, [collections, search])

  const columns: ColumnDef<AdminCollection, unknown>[] = [
    {
      accessorKey: "title",
      header: "Título",
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-fg-base">{row.original.title}</p>
          <p className="text-[11px] text-fg-muted">/{row.original.handle}</p>
        </div>
      ),
    },
    {
      id: "products",
      header: "Produtos",
      cell: ({ row }) => (
        <span className="tabular-nums text-fg-subtle">
          {row.original.products?.length ?? 0} produtos
        </span>
      ),
    },
    {
      accessorKey: "created_at",
      header: "Criada em",
      cell: ({ row }) => (
        <span className="text-[12px] text-fg-subtle">
          {formatShortDate(row.original.created_at)}
        </span>
      ),
    },
  ]

  const bulkActions: BulkAction<AdminCollection>[] = [
    {
      label: "Eliminar selecionadas",
      variant: "outlineDanger",
      onAction: (rows) => setDeleteTargets(rows),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Coleções"
        icon={<FolderKanban className="h-4 w-4" strokeWidth={1.75} />}
        primaryAction={{
          label: "Criar coleção",
          href: "/colecoes/novo",
          icon: <Plus className="h-3.5 w-3.5" />,
        }}
      />

      <ResourceCard noPadding>
        <FilterBar
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Pesquisar coleções..."
        />

        <DataTable
          data={filtered}
          columns={columns}
          loading={isLoading}
          enableSelection
          bulkActions={bulkActions}
          getRowId={(r) => r.id}
          onRowClick={(col) => navigate(`/colecoes/${col.id}`)}
          emptyContent={
            <EmptyState
              icon={<FolderKanban className="h-5 w-5" />}
              title="Organize o catálogo em coleções"
              description="Agrupe produtos em vitrines sazonais ou destaques da página inicial."
              actionLabel="Criar coleção"
              actionHref="/colecoes/novo"
            />
          }
        />
      </ResourceCard>

      <ConfirmDialog
        open={deleteTargets.length > 0}
        onOpenChange={(open) => {
          if (!open) setDeleteTargets([])
        }}
        title="Eliminar coleção(ões)?"
        description="Os produtos continuam no catálogo, apenas deixam de estar agrupados nesta coleção."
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
