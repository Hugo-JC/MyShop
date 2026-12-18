import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { ColumnDef } from "@tanstack/react-table"
import { Plus, Tags } from "lucide-react"
import { toast } from "sonner"
import { DataTable } from "@/components/shared/data-table"
import { EmptyState } from "@/components/shared/empty-state"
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
import type { AdminPriceList } from "@/lib/types"
import { formatShortDate } from "@/lib/utils"

export function PriceListsPage() {
  const queryClient = useQueryClient()
  const [modalOpen, setModalOpen] = useState(false)
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [type, setType] = useState<"sale" | "override">("sale")
  const [currency, setCurrency] = useState("aoa")
  const [adjustment, setAdjustment] = useState("10")

  const { data: priceLists = [], isLoading } = useQuery({
    queryKey: ["price-lists"],
    queryFn: () => adminApi.listPriceLists(),
  })

  const createMutation = useMutation({
    mutationFn: () => {
      if (!title.trim()) throw new Error("Indique o título da lista de preços.")
      return adminApi.createPriceList({
        title: title.trim(),
        description: description.trim() || undefined,
        type,
        currency_code: currency,
        adjustment_percentage: Number(adjustment) || 0,
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["price-lists"] })
      setModalOpen(false)
      setTitle("")
      setDescription("")
      toast.success("Lista de preços criada.")
    },
    onError: (err) =>
      toast.error(
        err instanceof Error ? err.message : "Erro ao criar lista de preços."
      ),
  })

  const columns: ColumnDef<AdminPriceList, unknown>[] = [
    {
      accessorKey: "title",
      header: "Catálogo / Lista",
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-fg-base">{row.original.title}</p>
          {row.original.description ? (
            <p className="text-[11px] text-fg-muted">
              {row.original.description}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      accessorKey: "type",
      header: "Tipo",
      cell: ({ row }) => (
        <span className="text-[12px] text-fg-subtle">
          {row.original.type === "sale" ? "Promoção" : "Tabela específica"}
        </span>
      ),
    },
    {
      accessorKey: "status",
      header: "Estado",
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
    },
    {
      id: "adjustment",
      header: "Ajuste / Moeda",
      cell: ({ row }) => (
        <span className="tabular-nums text-[12px] text-fg-base">
          {row.original.adjustment_percentage
            ? `-${row.original.adjustment_percentage}%`
            : "Personalizado"}{" "}
          · {(row.original.currency_code || "aoa").toUpperCase()}
        </span>
      ),
    },
    {
      accessorKey: "created_at",
      header: "Criado em",
      cell: ({ row }) => (
        <span className="text-[12px] text-fg-subtle">
          {formatShortDate(row.original.created_at)}
        </span>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Listas de preços e catálogos"
        subtitle="Defina preços promocionais ou tabelas específicas por moeda."
        icon={<Tags className="h-4 w-4" strokeWidth={1.75} />}
        primaryAction={{
          label: "Nova lista de preços",
          onClick: () => setModalOpen(true),
          icon: <Plus className="h-3.5 w-3.5" />,
        }}
      />

      <ResourceCard noPadding>
        <DataTable
          data={priceLists}
          columns={columns}
          loading={isLoading}
          getRowId={(r) => r.id}
          emptyContent={
            <EmptyState
              icon={<Tags className="h-5 w-5" />}
              title="Crie listas de preços dedicadas"
              description="Configure descontos em massa ou preços B2B em Kz, EUR ou USD."
              actionLabel="Nova lista de preços"
              onAction={() => setModalOpen(true)}
            />
          }
        />
      </ResourceCard>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nova lista de preços</DialogTitle>
            <DialogDescription>
              Crie um catálogo promocional ou tabela de preços alternativa.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 p-5">
            <div className="space-y-1.5">
              <Label htmlFor="pl-title">Título</Label>
              <Input
                id="pl-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex.: Liquidação Fim de Semana"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pl-desc">Descrição</Label>
              <Input
                id="pl-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Aplicado automaticamente na Loja Virtual"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Tipo</Label>
                <Select
                  value={type}
                  onValueChange={(v) => setType(v as "sale" | "override")}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="sale">Promoção</SelectItem>
                    <SelectItem value="override">Tabela</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Moeda</Label>
                <Select value={currency} onValueChange={setCurrency}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="aoa">AOA</SelectItem>
                    <SelectItem value="eur">EUR</SelectItem>
                    <SelectItem value="usd">USD</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pl-adj">Desconto (%)</Label>
                <Input
                  id="pl-adj"
                  type="number"
                  min={0}
                  max={99}
                  value={adjustment}
                  onChange={(e) => setAdjustment(e.target.value)}
                />
              </div>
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
              {createMutation.isPending ? "A guardar..." : "Criar lista"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
