import { defineRouteConfig } from "@medusajs/admin-sdk"
import { toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { ColumnDef } from "@tanstack/react-table"
import {
  ChevronRight,
  Gift,
  Percent,
  Plus,
  ShoppingBag,
  Sparkles,
  Tag,
  Truck,
} from "../../components/icons"
import { useMemo, useState } from "react"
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
  DialogHeader,
  DialogTitle,
} from "../../components/ui/dialog"
import { Input } from "../../components/ui/input"
import { Label } from "../../components/ui/label"
import { RadioGroup, RadioGroupItem } from "../../components/ui/radio-group"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select"
import { adminApi } from "../../lib/admin-api"
import type { PromotionItem, PromotionType } from "../../lib/types"
import { formatAoa } from "../../lib/utils"

const DISCOUNT_TYPES: Array<{
  id: PromotionType
  title: string
  subtitle: string
  icon: typeof Tag
}> = [
  {
    id: "amount_off_products",
    title: "Desconto em produtos",
    subtitle: "Aplique desconto a produtos ou coleções específicos.",
    icon: Tag,
  },
  {
    id: "amount_off_order",
    title: "Desconto no pedido",
    subtitle: "Reduza o valor total do carrinho em Kz ou percentagem.",
    icon: ShoppingBag,
  },
  {
    id: "buy_x_get_y",
    title: "Compre X e leve Y",
    subtitle: "Ofereça vantagens em combinações de artigos.",
    icon: Gift,
  },
  {
    id: "free_shipping",
    title: "Frete grátis",
    subtitle: "Isente portes para entregas em Luanda ou províncias.",
    icon: Truck,
  },
]

const DiscountsStudioPage = () => {
  const queryClient = useQueryClient()
  const [typeModalOpen, setTypeModalOpen] = useState(false)
  const [creatingType, setCreatingType] = useState<PromotionType | null>(null)
  const [search, setSearch] = useState("")
  const [statusTab, setStatusTab] = useState<"all" | "active" | "draft">("all")

  const [code, setCode] = useState("LUANDA15")
  const [valueType, setValueType] = useState<"percentage" | "fixed">("percentage")
  const [valueAmount, setValueAmount] = useState("15")
  const [minOrderAoa, setMinOrderAoa] = useState("20000")
  const [usageLimit, setUsageLimit] = useState("100")

  const { data, isLoading } = useQuery({
    queryKey: ["polaris-promotions"],
    queryFn: () => adminApi.listPromotions(),
  })

  const promotions = data?.promotions ?? []

  const createPromoMutation = useMutation({
    mutationFn: () => {
      const selectedType = creatingType ?? "amount_off_order"
      const numericValue =
        selectedType === "free_shipping" ? 100 : Number(valueAmount) || 0

      return adminApi.createPromotion({
        code: code.trim().toUpperCase(),
        title: code.trim().toUpperCase(),
        type: selectedType,
        value_type: selectedType === "free_shipping" ? "percentage" : valueType,
        value: numericValue,
        status: "active",
        usage_limit: usageLimit ? Number(usageLimit) : null,
        min_order_aoa: minOrderAoa ? Number(minOrderAoa) : undefined,
        starts_at: new Date().toISOString(),
        ends_at: null,
      })
    },
    onSuccess: (created) => {
      toast.success(`Desconto ${created.code} ativado com sucesso.`)
      setCreatingType(null)
      queryClient.invalidateQueries({ queryKey: ["polaris-promotions"] })
    },
    onError: () => {
      toast.error("Não foi possível criar o desconto.")
    },
  })

  const generateCode = () => {
    const suffix = Math.random().toString(36).substring(2, 6).toUpperCase()
    setCode(`MYSHOP${suffix}`)
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return promotions.filter((p) => {
      if (statusTab !== "all" && p.status !== statusTab) return false
      if (!q) return true
      return (
        p.code.toLowerCase().includes(q) || p.title.toLowerCase().includes(q)
      )
    })
  }, [promotions, statusTab, search])

  const columns = useMemo<ColumnDef<PromotionItem, unknown>[]>(
    () => [
      {
        accessorKey: "code",
        header: "Código / Título",
        cell: ({ row }) => (
          <div>
            <p className="font-mono font-semibold text-[var(--fg-base)]">
              {row.original.code}
            </p>
            <p className="text-[12px] text-[var(--fg-subtle)]">
              {DISCOUNT_TYPES.find((t) => t.id === row.original.type)?.title ||
                "Desconto"}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "value",
        header: "Benefício",
        cell: ({ row }) =>
          row.original.type === "free_shipping" ? (
            <span>Frete grátis</span>
          ) : row.original.value_type === "percentage" ? (
            <span className="font-mono font-medium tabular-nums">
              {row.original.value}% de desconto
            </span>
          ) : (
            <MoneyDisplay amount={row.original.value} className="font-medium" />
          ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => (
          <StatusBadge
            tone={row.original.status === "active" ? "green" : "neutral"}
          >
            {row.original.status === "active" ? "Ativo" : "Rascunho"}
          </StatusBadge>
        ),
      },
      {
        accessorKey: "usage_count",
        header: "Utilizações",
        meta: { align: "right" },
        cell: ({ row }) => (
          <span className="font-mono tabular-nums text-[var(--fg-base)]">
            {row.original.usage_count}
            {row.original.usage_limit ? ` / ${row.original.usage_limit}` : ""}
          </span>
        ),
      },
    ],
    []
  )

  const selectedMeta = DISCOUNT_TYPES.find((d) => d.id === creatingType)

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Descontos"
        subtitle="Crie códigos promocionais e campanhas de frete grátis em Kwanza (AOA)."
        backTo={creatingType ? undefined : "/promotions"}
        primaryAction={
          creatingType ? (
            <Button
              variant="primary"
              size="md"
              loading={createPromoMutation.isPending}
              disabled={!code.trim()}
              onClick={() => createPromoMutation.mutate()}
            >
              Guardar desconto
            </Button>
          ) : (
            <Button
              variant="primary"
              size="md"
              onClick={() => setTypeModalOpen(true)}
            >
              <Plus className="h-3.5 w-3.5" />
              Criar desconto
            </Button>
          )
        }
        secondaryActions={
          creatingType ? (
            <Button variant="secondary" onClick={() => setCreatingType(null)}>
              Cancelar
            </Button>
          ) : undefined
        }
      />

      {creatingType ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="flex flex-col gap-4 lg:col-span-8">
            <ResourceCard
              title={selectedMeta?.title || "Configurar desconto"}
              description={selectedMeta?.subtitle}
            >
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="promo-code">Código de desconto</Label>
                    <button
                      type="button"
                      onClick={generateCode}
                      className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--myshop-brand)] hover:underline cursor-pointer"
                    >
                      <Sparkles className="h-3 w-3" />
                      Gerar código aleatório
                    </button>
                  </div>
                  <Input
                    id="promo-code"
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    className="font-mono uppercase"
                    placeholder="EX: NATAL20"
                  />
                  <p className="text-[12px] text-[var(--fg-subtle)]">
                    Os clientes inserem este código no checkout da loja.
                  </p>
                </div>

                {creatingType !== "free_shipping" && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="flex flex-col gap-1.5">
                      <Label>Tipo de valor</Label>
                      <Select
                        value={valueType}
                        onValueChange={(v) =>
                          setValueType(v as "percentage" | "fixed")
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="percentage">Percentagem (%)</SelectItem>
                          <SelectItem value="fixed">Valor fixo (AOA)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="promo-val">
                        {valueType === "percentage"
                          ? "Percentagem (%)"
                          : "Montante (Kz)"}
                      </Label>
                      <Input
                        id="promo-val"
                        type="number"
                        min={1}
                        className="font-mono tabular-nums"
                        value={valueAmount}
                        onChange={(e) => setValueAmount(e.target.value)}
                      />
                    </div>
                  </div>
                )}
              </div>
            </ResourceCard>

            <ResourceCard title="Requisitos mínimos e limites">
              <div className="flex flex-col gap-4">
                <RadioGroup
                  value={minOrderAoa ? "min_amount" : "none"}
                  onValueChange={(v) =>
                    setMinOrderAoa(v === "none" ? "" : "20000")
                  }
                >
                  <label className="flex items-center gap-2 text-[13px] cursor-pointer">
                    <RadioGroupItem value="none" />
                    <span>Sem requisitos mínimos</span>
                  </label>
                  <label className="flex items-center gap-2 text-[13px] cursor-pointer">
                    <RadioGroupItem value="min_amount" />
                    <span>Valor mínimo de compra (Kz)</span>
                  </label>
                </RadioGroup>

                {minOrderAoa !== "" && (
                  <div className="max-w-xs">
                    <Input
                      type="number"
                      className="font-mono tabular-nums"
                      value={minOrderAoa}
                      onChange={(e) => setMinOrderAoa(e.target.value)}
                    />
                  </div>
                )}

                <div className="max-w-xs flex flex-col gap-1.5 border-t border-[var(--border-base)] pt-4">
                  <Label htmlFor="promo-limit">Limite máximo de utilizações</Label>
                  <Input
                    id="promo-limit"
                    type="number"
                    className="font-mono tabular-nums"
                    value={usageLimit}
                    onChange={(e) => setUsageLimit(e.target.value)}
                    placeholder="Sem limite"
                  />
                </div>
              </div>
            </ResourceCard>
          </div>

          <div className="lg:col-span-4">
            <ResourceCard
              title="Resumo"
              action={<StatusBadge tone="green">Pronto a ativar</StatusBadge>}
            >
              <div className="flex flex-col gap-3 text-[13px]">
                <div>
                  <p className="font-mono text-[15px] font-semibold text-[var(--fg-base)]">
                    {code || "SEM-CÓDIGO"}
                  </p>
                  <p className="text-[12px] text-[var(--fg-subtle)]">
                    {selectedMeta?.title}
                  </p>
                </div>

                <ul className="list-disc space-y-1.5 pl-4 text-[12.5px] text-[var(--fg-base)]">
                  <li>
                    {creatingType === "free_shipping"
                      ? "Portes gratuitos na encomenda"
                      : valueType === "percentage"
                        ? `${valueAmount || 0}% de desconto aplicado`
                        : `${formatAoa(Number(valueAmount) || 0)} de desconto fixo`}
                  </li>
                  <li>
                    {minOrderAoa
                      ? `Compra mínima de ${formatAoa(Number(minOrderAoa) || 0)}`
                      : "Sem requisito mínimo de compra"}
                  </li>
                  <li>
                    {usageLimit
                      ? `Máximo de ${usageLimit} utilizações`
                      : "Utilizações ilimitadas"}
                  </li>
                </ul>
              </div>
            </ResourceCard>
          </div>
        </div>
      ) : (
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
                id: "draft",
                label: "Rascunhos",
                count: promotions.filter((p) => p.status !== "active").length,
              },
            ]}
            activeTab={statusTab}
            onTabChange={(v) => setStatusTab(v as "all" | "active" | "draft")}
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Pesquisar código de desconto..."
          />
          <DataTable
            data={filtered}
            columns={columns}
            loading={isLoading}
            emptyState={
              <EmptyState
                icon={<Percent className="h-5 w-5" />}
                title="Gerir descontos e promoções"
                description="Crie códigos promocionais percentuais, descontos fixos em Kz ou campanhas de frete grátis."
                actionLabel="Criar desconto"
                onAction={() => setTypeModalOpen(true)}
              />
            }
          />
        </ResourceCard>
      )}

      <Dialog open={typeModalOpen} onOpenChange={setTypeModalOpen}>
        <DialogContent className="max-w-[480px]">
          <DialogHeader>
            <DialogTitle>Selecionar tipo de desconto</DialogTitle>
            <DialogDescription>
              Escolha o formato da promoção que pretende disponibilizar na loja.
            </DialogDescription>
          </DialogHeader>
          <div className="divide-y divide-[var(--border-base)]">
            {DISCOUNT_TYPES.map((item) => {
              const Icon = item.icon
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setCreatingType(item.id)
                    setTypeModalOpen(false)
                  }}
                  className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors hover:bg-[var(--myshop-surface-subtle)] cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border-0 bg-[var(--myshop-surface-subtle)] text-[var(--fg-base)]">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-[13px] font-semibold text-[var(--fg-base)]">
                        {item.title}
                      </p>
                      <p className="text-[12px] text-[var(--fg-subtle)]">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-[var(--fg-muted)]" />
                </button>
              )
            })}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export const config = defineRouteConfig({
  label: "Descontos",
  icon: Percent,
  nested: "/promotions",
})

export default DiscountsStudioPage
