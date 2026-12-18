import { useMemo, useState } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { ColumnDef } from "@tanstack/react-table"
import { ArrowRight, FileEdit, Plus } from "lucide-react"
import { toast } from "sonner"
import { DataTable } from "@/components/shared/data-table"
import { EmptyState } from "@/components/shared/empty-state"
import { FilterBar } from "@/components/shared/filter-bar"
import { MoneyDisplay } from "@/components/shared/money-display"
import { PageHeader } from "@/components/shared/page-header"
import { ResourceCard } from "@/components/shared/resource-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { adminApi } from "@/lib/sdk"
import type { AdminDraftOrder } from "@/lib/types"
import { formatDate } from "@/lib/utils"

export function DraftOrdersPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState("")
  const [activeTab, setActiveTab] = useState("all")
  const [modalOpen, setModalOpen] = useState(
    () => searchParams.get("novo") === "1"
  )

  const [email, setEmail] = useState("")
  const [selectedProductId, setSelectedProductId] = useState("")
  const [quantity, setQuantity] = useState("1")
  const [note, setNote] = useState("")

  const { data: drafts = [], isLoading } = useQuery({
    queryKey: ["draft-orders"],
    queryFn: () => adminApi.listDraftOrders(),
  })

  const { data: products = [] } = useQuery({
    queryKey: ["products"],
    queryFn: () => adminApi.listProducts(),
  })

  const createMutation = useMutation({
    mutationFn: async () => {
      if (!email.trim()) throw new Error("Indique o email do cliente.")
      const prod =
        products.find((p) => p.id === selectedProductId) ?? products[0]
      if (!prod) throw new Error("Adicione pelo menos um produto no catálogo.")
      const variant = prod.variants[0]
      const unitPrice =
        variant?.prices.find((pr) => pr.currency_code === "aoa")?.amount ??
        variant?.prices[0]?.amount ??
        0
      const qty = Math.max(1, Number(quantity) || 1)
      const total = unitPrice * qty
      return adminApi.createDraftOrder({
        currency_code: "aoa",
        email: email.trim(),
        items: [
          {
            id: `doi_${Date.now()}`,
            title: prod.title,
            variant_title: variant?.title || "Padrão",
            sku: variant?.sku || null,
            quantity: qty,
            unit_price: unitPrice,
            total,
          },
        ],
        subtotal: total,
        tax_total: 0,
        total,
        note: note.trim() || null,
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["draft-orders"] })
      setModalOpen(false)
      setSearchParams({})
      setEmail("")
      setNote("")
      toast.success("Pedido de rascunho criado.")
    },
    onError: (err) =>
      toast.error(err instanceof Error ? err.message : "Erro ao criar rascunho."),
  })

  const convertMutation = useMutation({
    mutationFn: (id: string) => adminApi.completeDraftOrder(id),
    onSuccess: (order) => {
      queryClient.invalidateQueries({ queryKey: ["draft-orders"] })
      queryClient.invalidateQueries({ queryKey: ["orders"] })
      toast.success(`Rascunho convertido no pedido #${order.display_id}.`)
      navigate(`/pedidos/${order.id}`)
    },
    onError: () => toast.error("Não foi possível converter o rascunho."),
  })

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return drafts.filter((d) => {
      if (activeTab === "open" && d.status !== "open") return false
      if (activeTab === "completed" && d.status !== "completed") return false
      if (!q) return true
      return (
        String(d.display_id).includes(q) ||
        d.email.toLowerCase().includes(q)
      )
    })
  }, [drafts, activeTab, search])

  const columns: ColumnDef<AdminDraftOrder, unknown>[] = [
    {
      accessorKey: "display_id",
      header: "Rascunho",
      cell: ({ row }) => (
        <span className="font-semibold text-fg-base tabular-nums">
          #D{row.original.display_id}
        </span>
      ),
    },
    {
      accessorKey: "created_at",
      header: "Data",
      cell: ({ row }) => (
        <span className="text-[12px] text-fg-subtle">
          {formatDate(row.original.created_at)}
        </span>
      ),
    },
    {
      accessorKey: "email",
      header: "Cliente",
      cell: ({ row }) => (
        <span className="text-fg-base">{row.original.email}</span>
      ),
    },
    {
      accessorKey: "status",
      header: "Estado",
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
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
    {
      id: "actions",
      header: "",
      cell: ({ row }) =>
        row.original.status === "open" ? (
          <div className="flex justify-end">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={convertMutation.isPending}
              onClick={() => convertMutation.mutate(row.original.id)}
            >
              Converter em pedido
              <ArrowRight className="h-3 w-3" />
            </Button>
          </div>
        ) : null,
    },
  ]

  return (
    <div>
      <PageHeader
        title="Rascunhos"
        subtitle="Pedidos criados manualmente por telefone, WhatsApp ou atendimento direto."
        icon={<FileEdit className="h-4 w-4" strokeWidth={1.75} />}
        primaryAction={{
          label: "Criar rascunho",
          onClick: () => setModalOpen(true),
          icon: <Plus className="h-3.5 w-3.5" />,
        }}
      />

      <ResourceCard noPadding>
        <FilterBar
          tabs={[
            { id: "all", label: "Todos", count: drafts.length },
            {
              id: "open",
              label: "Abertos",
              count: drafts.filter((d) => d.status === "open").length,
            },
            {
              id: "completed",
              label: "Concluídos",
              count: drafts.filter((d) => d.status === "completed").length,
            },
          ]}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Pesquisar #rascunho ou email..."
        />

        <DataTable
          data={filtered}
          columns={columns}
          loading={isLoading}
          getRowId={(r) => r.id}
          emptyContent={
            <EmptyState
              icon={<FileEdit className="h-5 w-5" />}
              title="Sem pedidos em rascunho"
              description="Crie orçamentos ou pedidos manuais e converta-os em pedidos oficiais quando o cliente confirmar."
              actionLabel="Criar rascunho"
              onAction={() => setModalOpen(true)}
            />
          }
        />
      </ResourceCard>

      <Dialog
        open={modalOpen}
        onOpenChange={(open) => {
          setModalOpen(open)
          if (!open) setSearchParams({})
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Novo pedido de rascunho</DialogTitle>
            <DialogDescription>
              Selecione o produto e o cliente para registar um orçamento em Kz.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 p-5">
            <div className="space-y-1.5">
              <Label htmlFor="draft-email">Email do cliente</Label>
              <Input
                id="draft-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="cliente@exemplo.ao"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_100px]">
              <div className="space-y-1.5">
                <Label>Produto</Label>
                <Select
                  value={selectedProductId || products[0]?.id || ""}
                  onValueChange={setSelectedProductId}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Escolha um produto" />
                  </SelectTrigger>
                  <SelectContent>
                    {products.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="draft-qty">Quantidade</Label>
                <Input
                  id="draft-qty"
                  type="number"
                  min={1}
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="draft-note">Nota interna (opcional)</Label>
              <Input
                id="draft-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Ex.: Pedido solicitado via WhatsApp"
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setModalOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={createMutation.isPending}
              onClick={() => createMutation.mutate()}
            >
              {createMutation.isPending ? "A criar..." : "Guardar rascunho"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
