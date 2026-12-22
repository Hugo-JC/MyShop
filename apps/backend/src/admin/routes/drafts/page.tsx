import { defineRouteConfig } from "@medusajs/admin-sdk"
import { toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { ColumnDef } from "@tanstack/react-table"
import { CheckCircle2, FileText, Plus } from "../../components/icons"
import { useEffect, useMemo, useState } from "react"
import { DataTable } from "../../components/shared/data-table"
import { EmptyState } from "../../components/shared/empty-state"
import { FilterBar } from "../../components/shared/filter-bar"
import { MoneyDisplay } from "../../components/shared/money-display"
import { PageHeader } from "../../components/shared/page-header"
import { ResourceCard } from "../../components/shared/resource-card"
import { StatusBadge } from "../../components/shared/status-badge"
import { Button } from "../../components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../components/ui/dialog"
import { Input } from "../../components/ui/input"
import { Label } from "../../components/ui/label"
import { Textarea } from "../../components/ui/textarea"
import {
  readActiveStoreId,
  subscribeActiveStoreChange,
} from "../../lib/active-store"
import { adminApi } from "../../lib/admin-api"
import { sdk } from "../../lib/client"
import type { AdminMystoreStore } from "../../lib/design-tokens"
import type { DraftOrderItem } from "../../lib/types"
import { formatDatePt } from "../../lib/utils"

type DraftTab = "all" | "open" | "completed"

const DraftsPage = () => {
  const queryClient = useQueryClient()
  const [activeStoreId, setActiveStoreIdState] = useState<string>(() =>
    readActiveStoreId()
  )
  const [tab, setTab] = useState<DraftTab>("all")
  const [search, setSearch] = useState("")
  const [createOpen, setCreateOpen] = useState(false)
  const [form, setForm] = useState({
    customer_name: "",
    customer_email: "",
    total_aoa: "",
    items_count: "1",
    notes: "",
  })

  useEffect(() => {
    return subscribeActiveStoreChange((nextStoreId) => {
      setActiveStoreIdState(nextStoreId)
    })
  }, [])

  const { data: storesData } = useQuery({
    queryKey: ["mystore-stores"],
    queryFn: () =>
      sdk.client.fetch<{ stores: AdminMystoreStore[] }>("/admin/mystore/stores"),
  })

  const activeStore = useMemo(() => {
    const stores = storesData?.stores ?? []
    return stores.find((s) => s.id === activeStoreId) ?? stores[0] ?? null
  }, [storesData?.stores, activeStoreId])

  const activeSalesChannelId = activeStore?.sales_channel_id ?? null

  const { data, isLoading } = useQuery({
    queryKey: ["polaris-draft-orders", activeSalesChannelId ?? "all"],
    queryFn: () =>
      adminApi.listDraftOrders({ salesChannelId: activeSalesChannelId }),
  })

  const draftOrders = data?.draftOrders ?? []

  const createDraftMutation = useMutation({
    mutationFn: () =>
      adminApi.createDraftOrder({
        customer_name: form.customer_name.trim(),
        customer_email: form.customer_email.trim(),
        total_aoa: Number(form.total_aoa) || 0,
        items_count: Number(form.items_count) || 1,
        notes: form.notes.trim() || undefined,
        sales_channel_id: activeSalesChannelId,
      }),
    onSuccess: (created) => {
      toast.success(`Rascunho #${created.display_id} criado.`)
      setCreateOpen(false)
      setForm({
        customer_name: "",
        customer_email: "",
        total_aoa: "",
        items_count: "1",
        notes: "",
      })
      queryClient.invalidateQueries({ queryKey: ["polaris-draft-orders"] })
    },
    onError: (err: Error) => {
      toast.error(err.message || "Não foi possível criar o rascunho.")
    },
  })

  const convertMutation = useMutation({
    mutationFn: (id: string) => adminApi.convertDraftToOrder(id),
    onSuccess: () => {
      toast.success("Rascunho convertido em pedido ativo.")
      queryClient.invalidateQueries({ queryKey: ["polaris-draft-orders"] })
      queryClient.invalidateQueries({ queryKey: ["mystore-admin-overview"] })
      queryClient.invalidateQueries({ queryKey: ["mystore-admin-analytics"] })
    },
    onError: (err: Error) => {
      toast.error(err.message || "Não foi possível converter o rascunho.")
    },
  })

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return draftOrders.filter((d) => {
      if (tab !== "all" && d.status !== tab) return false
      if (!q) return true
      return (
        String(d.display_id).includes(q) ||
        d.customer_name.toLowerCase().includes(q) ||
        d.customer_email.toLowerCase().includes(q)
      )
    })
  }, [draftOrders, tab, search])

  const columns = useMemo<ColumnDef<DraftOrderItem, unknown>[]>(
    () => [
      {
        accessorKey: "display_id",
        header: "Rascunho",
        cell: ({ row }) => (
          <span className="font-mono font-semibold text-[var(--fg-base)] tabular-nums">
            #D{row.original.display_id}
          </span>
        ),
      },
      {
        accessorKey: "created_at",
        header: "Data",
        cell: ({ row }) => (
          <span className="text-[var(--fg-subtle)]">
            {formatDatePt(row.original.created_at)}
          </span>
        ),
      },
      {
        accessorKey: "customer_name",
        header: "Cliente",
        cell: ({ row }) => (
          <div>
            <p className="font-medium text-[var(--fg-base)]">
              {row.original.customer_name}
            </p>
            <p className="text-[12px] text-[var(--fg-subtle)]">
              {row.original.customer_email}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "status",
        header: "Estado",
        cell: ({ row }) => (
          <StatusBadge
            tone={row.original.status === "completed" ? "green" : "orange"}
          >
            {row.original.status === "completed" ? "Concluído" : "Em aberto"}
          </StatusBadge>
        ),
      },
      {
        accessorKey: "total_aoa",
        header: "Total",
        meta: { align: "right" },
        cell: ({ row }) => (
          <MoneyDisplay
            amount={row.original.total_aoa}
            className="font-semibold text-[var(--fg-base)]"
          />
        ),
      },
      {
        id: "actions",
        header: "",
        meta: { align: "right" },
        cell: ({ row }) =>
          row.original.status === "open" ? (
            <Button
              variant="secondary"
              size="sm"
              loading={convertMutation.isPending}
              onClick={(e) => {
                e.stopPropagation()
                convertMutation.mutate(row.original.id)
              }}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Converter em pedido
            </Button>
          ) : (
            <span className="text-[12px] text-[var(--fg-muted)]">Faturado</span>
          ),
      },
    ],
    [convertMutation]
  )

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Rascunhos"
        subtitle="Crie pedidos manuais, envie faturas por WhatsApp e converta em encomendas finais."
        primaryAction={
          <Button variant="primary" size="md" onClick={() => setCreateOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            Criar rascunho
          </Button>
        }
      />

      <ResourceCard noPadding>
        <FilterBar
          tabs={[
            { id: "all", label: "Todos", count: draftOrders.length },
            {
              id: "open",
              label: "Em aberto",
              count: draftOrders.filter((d) => d.status === "open").length,
            },
            {
              id: "completed",
              label: "Concluídos",
              count: draftOrders.filter((d) => d.status === "completed").length,
            },
          ]}
          activeTab={tab}
          onTabChange={(v) => setTab(v as DraftTab)}
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Pesquisar por cliente ou #rascunho..."
        />

        <DataTable
          data={filtered}
          columns={columns}
          loading={isLoading}
          emptyState={
            <EmptyState
              icon={<FileText className="h-5 w-5" />}
              title="Crie pedidos e envie faturas manualmente"
              description="Aceite pagamentos por telefone, fature clientes empresariais ou crie encomendas personalizadas em Kwanza."
              actionLabel="Criar pedido em rascunho"
              onAction={() => setCreateOpen(true)}
            />
          }
        />
      </ResourceCard>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Novo pedido em rascunho</DialogTitle>
            <DialogDescription>
              Prepare um orçamento ou venda assistida para envio ao cliente.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4 p-5">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="draft-name">Nome do cliente</Label>
              <Input
                id="draft-name"
                value={form.customer_name}
                onChange={(e) =>
                  setForm((p) => ({ ...p, customer_name: e.target.value }))
                }
                placeholder="Ex: Ana Paula Mendes"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="draft-email">E-mail</Label>
              <Input
                id="draft-email"
                type="email"
                value={form.customer_email}
                onChange={(e) =>
                  setForm((p) => ({ ...p, customer_email: e.target.value }))
                }
                placeholder="cliente@exemplo.ao"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="draft-total">Valor total (Kz)</Label>
                <Input
                  id="draft-total"
                  type="number"
                  className="font-mono tabular-nums"
                  value={form.total_aoa}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, total_aoa: e.target.value }))
                  }
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="draft-items">Qtd. de artigos</Label>
                <Input
                  id="draft-items"
                  type="number"
                  min={1}
                  className="font-mono tabular-nums"
                  value={form.items_count}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, items_count: e.target.value }))
                  }
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="draft-notes">Notas internas</Label>
              <Textarea
                id="draft-notes"
                value={form.notes}
                onChange={(e) =>
                  setForm((p) => ({ ...p, notes: e.target.value }))
                }
                placeholder="Ex: Entrega combinada para Talatona..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancelar
            </Button>
            <Button
              variant="primary"
              disabled={!form.customer_name.trim() || !form.customer_email.trim()}
              loading={createDraftMutation.isPending}
              onClick={() => createDraftMutation.mutate()}
            >
              Criar rascunho
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export const config = defineRouteConfig({
  label: "Rascunhos",
  icon: FileText,
  nested: "/orders",
})

export default DraftsPage
