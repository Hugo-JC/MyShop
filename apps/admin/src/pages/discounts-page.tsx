import { useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { ColumnDef } from "@tanstack/react-table"
import {
  ChevronRight,
  Gift,
  Percent,
  Plus,
  ShoppingBag,
  Tag,
  Truck,
} from "lucide-react"
import { toast } from "sonner"
import { ConfirmDialog } from "@/components/shared/confirm-dialog"
import { DataTable } from "@/components/shared/data-table"
import { EmptyState } from "@/components/shared/empty-state"
import { FilterBar } from "@/components/shared/filter-bar"
import { PageHeader } from "@/components/shared/page-header"
import { ResourceCard } from "@/components/shared/resource-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { adminApi } from "@/lib/sdk"
import type { AdminPromotion, PromotionKind } from "@/lib/types"
import { formatMoney } from "@/lib/utils"

const DISCOUNT_TYPES: {
  kind: PromotionKind
  title: string
  description: string
  icon: typeof Tag
}[] = [
  {
    kind: "product_discount",
    title: "Desconto no valor dos produtos",
    description: "Aplique percentagem ou valor fixo em itens do catálogo.",
    icon: Tag,
  },
  {
    kind: "buy_x_get_y",
    title: "Compre X, leve Y",
    description: "Ofereça produtos gratuitos ou com desconto por quantidade.",
    icon: Gift,
  },
  {
    kind: "order_discount",
    title: "Desconto no valor do pedido",
    description: "Aplique um desconto sobre o subtotal completo do carrinho.",
    icon: ShoppingBag,
  },
  {
    kind: "free_shipping",
    title: "Frete grátis",
    description: "Isente a taxa de entrega ao atingir requisitos mínimos.",
    icon: Truck,
  },
]

export function DiscountsPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [search, setSearch] = useState("")
  const [activeTab, setActiveTab] = useState("all")
  const [typeModalOpen, setTypeModalOpen] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)

  const { data: promotions = [], isLoading } = useQuery({
    queryKey: ["promotions"],
    queryFn: () => adminApi.listPromotions(),
  })

  const toggleMutation = useMutation({
    mutationFn: (id: string) => adminApi.togglePromotionStatus(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["promotions"] })
      toast.success("Estado do desconto atualizado.")
    },
    onError: () => toast.error("Falha ao alterar estado do desconto."),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => adminApi.deletePromotion(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["promotions"] })
      setDeleteId(null)
      toast.success("Desconto eliminado.")
    },
    onError: () => toast.error("Não foi possível eliminar o desconto."),
  })

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return promotions.filter((p) => {
      if (activeTab === "active" && p.status !== "active") return false
      if (activeTab === "inactive" && p.status === "active") return false
      if (!q) return true
      return p.code.toLowerCase().includes(q)
    })
  }, [promotions, activeTab, search])

  const describePromo = (p: AdminPromotion) => {
    if (p.kind === "free_shipping") return "Frete grátis"
    if (p.kind === "buy_x_get_y") {
      return `Compre ${p.application_method.buy_rules_min_quantity ?? 2}, leve ${p.application_method.apply_to_quantity ?? 1}`
    }
    if (p.application_method.type === "percentage") {
      return `${p.application_method.value}% de desconto`
    }
    return `${formatMoney(p.application_method.value, p.application_method.currency_code || "aoa")} de desconto`
  }

  const columns: ColumnDef<AdminPromotion, unknown>[] = [
    {
      accessorKey: "code",
      header: "Código / Título",
      cell: ({ row }) => (
        <div>
          <p className="font-semibold text-fg-base font-mono text-[12px]">
            {row.original.code}
          </p>
          <p className="text-[12px] text-fg-subtle">
            {describePromo(row.original)}
          </p>
        </div>
      ),
    },
    {
      id: "method",
      header: "Método",
      cell: ({ row }) => (
        <span className="text-[12px] text-fg-subtle">
          {row.original.is_automatic ? "Automático" : "Código"}
        </span>
      ),
    },
    {
      accessorKey: "status",
      header: "Estado",
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
    },
    {
      accessorKey: "usage_count",
      header: "Utilizações",
      cell: ({ row }) => (
        <span className="tabular-nums text-fg-subtle">
          {row.original.usage_count}
          {row.original.usage_limit ? ` / ${row.original.usage_limit}` : ""}
        </span>
      ),
    },
    {
      id: "actions",
      header: "",
      cell: ({ row }) => {
        const p = row.original
        return (
          <div className="flex justify-end gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={toggleMutation.isPending}
              onClick={() => toggleMutation.mutate(p.id)}
            >
              {p.status === "active" ? "Desativar" : "Ativar"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outlineDanger"
              onClick={() => setDeleteId(p.id)}
            >
              Eliminar
            </Button>
          </div>
        )
      },
    },
  ]

  return (
    <div>
      <PageHeader
        title="Descontos"
        icon={<Percent className="h-4 w-4" strokeWidth={1.75} />}
        primaryAction={{
          label: "Criar desconto",
          onClick: () => setTypeModalOpen(true),
          icon: <Plus className="h-3.5 w-3.5" />,
        }}
      />

      <ResourceCard noPadding>
        <FilterBar
          tabs={[
            { id: "all", label: "Todos", count: promotions.length },
            {
              id: "active",
              label: "Ativos",
              count: promotions.filter((p) => p.status === "active").length,
            },
            {
              id: "inactive",
              label: "Inativos",
              count: promotions.filter((p) => p.status !== "active").length,
            },
          ]}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Pesquisar código promocional..."
        />

        <DataTable
          data={filtered}
          columns={columns}
          loading={isLoading}
          getRowId={(r) => r.id}
          emptyContent={
            <EmptyState
              icon={<Percent className="h-5 w-5" />}
              title="Gerir códigos de desconto e promoções"
              description="Crie códigos promocionais ou descontos automáticos para aumentar as conversões na loja."
              actionLabel="Criar desconto"
              onAction={() => setTypeModalOpen(true)}
            />
          }
        />
      </ResourceCard>

      {/* Shopify Discount Type Selection Modal */}
      <Dialog open={typeModalOpen} onOpenChange={setTypeModalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Selecionar tipo de desconto</DialogTitle>
            <DialogDescription>
              Escolha como a promoção será calculada no carrinho do cliente.
            </DialogDescription>
          </DialogHeader>

          <div className="divide-y divide-border-subtle">
            {DISCOUNT_TYPES.map((item) => {
              const Icon = item.icon
              return (
                <button
                  key={item.kind}
                  type="button"
                  onClick={() => {
                    setTypeModalOpen(false)
                    navigate(`/descontos/novo?tipo=${item.kind}`)
                  }}
                  className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left hover:bg-surface-subtle transition-colors cursor-pointer"
                >
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border-base bg-surface-subtle text-fg-base">
                      <Icon className="h-4 w-4" strokeWidth={1.75} />
                    </span>
                    <div>
                      <p className="text-[13px] font-semibold text-fg-base">
                        {item.title}
                      </p>
                      <p className="text-[12px] text-fg-subtle">
                        {item.description}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-fg-muted shrink-0" />
                </button>
              )
            })}
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteId)}
        onOpenChange={(open) => {
          if (!open) setDeleteId(null)
        }}
        title="Eliminar desconto?"
        description="O código deixa imediatamente de poder ser aplicado no checkout."
        confirmLabel="Eliminar"
        destructive
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteId) deleteMutation.mutate(deleteId)
        }}
      />
    </div>
  )
}
