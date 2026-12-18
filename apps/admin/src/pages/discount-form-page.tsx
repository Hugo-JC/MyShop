import { useState } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Sparkles } from "lucide-react"
import { toast } from "sonner"
import { PageHeader } from "@/components/shared/page-header"
import { ResourceCard } from "@/components/shared/resource-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { adminApi } from "@/lib/sdk"
import type { PromotionKind } from "@/lib/types"
import { formatMoney } from "@/lib/utils"

const KIND_LABELS: Record<PromotionKind, string> = {
  product_discount: "Desconto no valor dos produtos",
  buy_x_get_y: "Compre X, leve Y",
  order_discount: "Desconto no valor do pedido",
  free_shipping: "Frete grátis",
}

export function DiscountFormPage() {
  const [searchParams] = useSearchParams()
  const kind =
    (searchParams.get("tipo") as PromotionKind | null) || "order_discount"
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const [isAutomatic, setIsAutomatic] = useState(false)
  const [code, setCode] = useState("")
  const [valueType, setValueType] = useState<"percentage" | "fixed">(
    "percentage"
  )
  const [value, setValue] = useState("10")
  const [buyQty, setBuyQty] = useState("2")
  const [getQty, setGetQty] = useState("1")
  const [minReqType, setMinReqType] = useState<"none" | "amount" | "quantity">(
    "none"
  )
  const [minReqValue, setMinReqValue] = useState("15000")
  const [hasUsageLimit, setHasUsageLimit] = useState(false)
  const [usageLimit, setUsageLimit] = useState("100")
  const [limitPerCustomer, setLimitPerCustomer] = useState(true)

  const generateCode = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    let result = "MYSHOP"
    for (let i = 0; i < 4; i++) {
      result += chars[Math.floor(Math.random() * chars.length)]
    }
    setCode(result)
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      const normalizedCode = code.trim().toUpperCase()
      if (!normalizedCode) {
        throw new Error(
          isAutomatic
            ? "Defina um título identificador para o desconto automático."
            : "Introduza ou gere um código de desconto."
        )
      }

      return adminApi.createPromotion({
        code: normalizedCode,
        is_automatic: isAutomatic,
        status: "active",
        type: kind === "buy_x_get_y" ? "buyget" : "standard",
        kind,
        application_method: {
          type: kind === "free_shipping" ? "percentage" : valueType,
          target_type:
            kind === "free_shipping"
              ? "shipping_methods"
              : kind === "product_discount" || kind === "buy_x_get_y"
                ? "items"
                : "order",
          value: kind === "free_shipping" ? 100 : Number(value) || 0,
          currency_code: "aoa",
          buy_rules_min_quantity:
            kind === "buy_x_get_y" ? Number(buyQty) || 2 : undefined,
          apply_to_quantity:
            kind === "buy_x_get_y" ? Number(getQty) || 1 : undefined,
        },
        min_requirement: {
          type: minReqType,
          value: minReqType === "none" ? undefined : Number(minReqValue) || 0,
        },
        usage_limit: hasUsageLimit ? Number(usageLimit) || 1 : null,
        limit_one_per_customer: limitPerCustomer,
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["promotions"] })
      toast.success("Desconto criado e ativado.")
      navigate("/descontos", { replace: true })
    },
    onError: (err) =>
      toast.error(
        err instanceof Error ? err.message : "Erro ao guardar desconto."
      ),
  })

  return (
    <div>
      <PageHeader
        title={KIND_LABELS[kind]}
        backHref="/descontos"
        backLabel="Voltar para Descontos"
        isDirty
        saving={saveMutation.isPending}
        onSave={() => saveMutation.mutate()}
        onDiscard={() => navigate("/descontos")}
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Left Main 2/3 */}
        <div className="space-y-5 lg:col-span-2">
          <ResourceCard title={KIND_LABELS[kind]}>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Método</Label>
                <div className="inline-flex rounded-lg border border-border-base bg-surface-subtle p-0.5">
                  <button
                    type="button"
                    onClick={() => setIsAutomatic(false)}
                    className={`rounded-md px-3 py-1.5 text-[12px] font-medium cursor-pointer transition-colors ${
                      !isAutomatic
                        ? "bg-surface text-fg-base shadow-xs"
                        : "text-fg-subtle"
                    }`}
                  >
                    Código de desconto
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsAutomatic(true)}
                    className={`rounded-md px-3 py-1.5 text-[12px] font-medium cursor-pointer transition-colors ${
                      isAutomatic
                        ? "bg-surface text-fg-base shadow-xs"
                        : "text-fg-subtle"
                    }`}
                  >
                    Desconto automático
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="promo-code">
                    {isAutomatic
                      ? "Título do desconto automático"
                      : "Código de desconto"}
                  </Label>
                  {!isAutomatic ? (
                    <Button
                      type="button"
                      variant="link"
                      onClick={generateCode}
                      className="text-[12px]"
                    >
                      <Sparkles className="h-3 w-3 mr-1" />
                      Gerar código aleatório
                    </Button>
                  ) : null}
                </div>
                <Input
                  id="promo-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder={isAutomatic ? "PROMO_VERAO" : "EX.: BEMVINDO15"}
                />
                <p className="text-[11px] text-fg-muted">
                  Os clientes introduzem este código na finalização da compra.
                </p>
              </div>
            </div>
          </ResourceCard>

          {kind !== "free_shipping" ? (
            <ResourceCard title="Valor do desconto">
              {kind === "buy_x_get_y" ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="buy-qty">Cliente compra (quantidade)</Label>
                    <Input
                      id="buy-qty"
                      type="number"
                      min={1}
                      value={buyQty}
                      onChange={(e) => setBuyQty(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="get-qty">Cliente recebe (quantidade)</Label>
                    <Input
                      id="get-qty"
                      type="number"
                      min={1}
                      value={getQty}
                      onChange={(e) => setGetQty(e.target.value)}
                    />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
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
                        <SelectItem value="fixed">Valor fixo (Kz)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="promo-val">Montante</Label>
                    <Input
                      id="promo-val"
                      type="number"
                      min={1}
                      value={value}
                      onChange={(e) => setValue(e.target.value)}
                      prefixSlot={valueType === "fixed" ? "Kz" : undefined}
                      suffixSlot={valueType === "percentage" ? "%" : undefined}
                    />
                  </div>
                </div>
              )}
            </ResourceCard>
          ) : null}

          <ResourceCard title="Requisitos mínimos de compra">
            <RadioGroup
              value={minReqType}
              onValueChange={(v) =>
                setMinReqType(v as "none" | "amount" | "quantity")
              }
              className="space-y-2.5"
            >
              <label className="flex items-center gap-2.5 text-[13px] cursor-pointer">
                <RadioGroupItem value="none" />
                <span>Sem requisitos mínimos</span>
              </label>
              <label className="flex items-center gap-2.5 text-[13px] cursor-pointer">
                <RadioGroupItem value="amount" />
                <span>Valor mínimo de compra (Kz)</span>
              </label>
              <label className="flex items-center gap-2.5 text-[13px] cursor-pointer">
                <RadioGroupItem value="quantity" />
                <span>Quantidade mínima de itens</span>
              </label>
            </RadioGroup>

            {minReqType !== "none" ? (
              <div className="mt-3 max-w-[220px]">
                <Input
                  type="number"
                  min={1}
                  value={minReqValue}
                  onChange={(e) => setMinReqValue(e.target.value)}
                  prefixSlot={minReqType === "amount" ? "Kz" : undefined}
                  suffixSlot={minReqType === "quantity" ? "itens" : undefined}
                />
              </div>
            ) : null}
          </ResourceCard>

          <ResourceCard title="Limites máximos de utilização">
            <div className="space-y-3">
              <label className="flex items-center gap-2.5 text-[13px] cursor-pointer">
                <Checkbox
                  checked={hasUsageLimit}
                  onCheckedChange={(v) => setHasUsageLimit(!!v)}
                />
                <span>Limitar número total de utilizações do desconto</span>
              </label>
              {hasUsageLimit ? (
                <div className="ml-6 max-w-[180px]">
                  <Input
                    type="number"
                    min={1}
                    value={usageLimit}
                    onChange={(e) => setUsageLimit(e.target.value)}
                  />
                </div>
              ) : null}
              <label className="flex items-center gap-2.5 text-[13px] cursor-pointer">
                <Checkbox
                  checked={limitPerCustomer}
                  onCheckedChange={(v) => setLimitPerCustomer(!!v)}
                />
                <span>Limitar a uma utilização por cliente</span>
              </label>
            </div>
          </ResourceCard>
        </div>

        {/* Right Live Summary Card */}
        <div className="space-y-5">
          <ResourceCard
            title={code || "Novo código"}
            headerAction={<StatusBadge status="active" label="Ativo" />}
          >
            <div className="space-y-3 text-[12px]">
              <div>
                <p className="font-semibold text-fg-base">Tipo e método</p>
                <p className="mt-0.5 text-fg-subtle">
                  {KIND_LABELS[kind]} ·{" "}
                  {isAutomatic ? "Automático" : "Código promocional"}
                </p>
              </div>
              <div>
                <p className="font-semibold text-fg-base">Detalhes</p>
                <ul className="mt-1 list-disc space-y-1 pl-4 text-fg-subtle">
                  <li>
                    {kind === "free_shipping"
                      ? "100% de desconto na entrega"
                      : kind === "buy_x_get_y"
                        ? `Compre ${buyQty}, leve ${getQty}`
                        : valueType === "percentage"
                          ? `${value || 0}% de desconto`
                          : `${formatMoney(Number(value) || 0, "aoa")} de desconto`}
                  </li>
                  <li>
                    {minReqType === "none"
                      ? "Sem requisito mínimo de compra"
                      : minReqType === "amount"
                        ? `Compra mínima de ${formatMoney(Number(minReqValue) || 0, "aoa")}`
                        : `Mínimo de ${minReqValue} itens no carrinho`}
                  </li>
                  <li>
                    {hasUsageLimit
                      ? `Máximo de ${usageLimit} utilizações`
                      : "Sem limite total de utilizações"}
                  </li>
                  {limitPerCustomer ? (
                    <li>Limite de 1 utilização por cliente</li>
                  ) : null}
                </ul>
              </div>
            </div>
          </ResourceCard>
        </div>
      </div>
    </div>
  )
}
