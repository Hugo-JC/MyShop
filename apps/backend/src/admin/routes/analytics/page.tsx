import { defineRouteConfig } from "@medusajs/admin-sdk"
import { useQuery } from "@tanstack/react-query"
import {
  AlertCircle,
  BarChart3,
  Download,
  TrendingDown,
  TrendingUp,
} from "../../components/icons"
import { useEffect, useState } from "react"
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { MoneyDisplay } from "../../components/shared/money-display"
import { PageHeader } from "../../components/shared/page-header"
import { ResourceCard } from "../../components/shared/resource-card"
import { Button } from "../../components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select"
import { Skeleton } from "../../components/ui/skeleton"
import {
  readActiveStoreId,
  setActiveStoreId,
  subscribeActiveStoreChange,
} from "../../lib/active-store"
import { adminApi } from "../../lib/admin-api"
import { sdk } from "../../lib/client"
import type { AdminMystoreStore } from "../../lib/design-tokens"
import type { AnalyticsRangeKey } from "../../lib/types"
import { formatAoa, formatPercent } from "../../lib/utils"

const ALL_STORES_VALUE = "all"

function csvSafeCell(value: string | number): string {
  const str = String(value)
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`
  }
  return safe
}

function renderPercentDelta(delta: number | null | undefined, suffix = "%") {
  if (delta === null || delta === undefined) {
    return (
      <span className="text-[12px] font-medium text-[var(--fg-muted)]">
        Sem base no período anterior
      </span>
    )
  }
  if (delta === 0) {
    return (
      <span className="text-[12px] font-medium text-[var(--fg-muted)]">
        Estável (0{suffix})
      </span>
    )
  }
  const positive = delta > 0
  const formatted = `${positive ? "+" : ""}${delta.toFixed(1).replace(".", ",")}${suffix}`
  return (
    <span
      className={`inline-flex items-center gap-1 text-[12px] font-medium ${
        positive ? "text-[var(--myshop-success)]" : "text-[var(--myshop-danger)]"
      }`}
    >
      {positive ? (
        <TrendingUp className="h-3 w-3" />
      ) : (
        <TrendingDown className="h-3 w-3" />
      )}
      {formatted}
    </span>
  )
}

const AnalyticsPage = () => {
  const [range, setRange] = useState<AnalyticsRangeKey>("30d")
  const [currency, setCurrency] = useState<"AOA" | "EUR">("AOA")
  const [selectedStoreId, setSelectedStoreId] = useState<string>(() => {
    const saved = readActiveStoreId()
    return saved || ALL_STORES_VALUE
  })

  useEffect(() => {
    return subscribeActiveStoreChange((nextStoreId) => {
      setSelectedStoreId(nextStoreId || ALL_STORES_VALUE)
    })
  }, [])

  const { data: storesData } = useQuery({
    queryKey: ["mystore-stores"],
    queryFn: () =>
      sdk.client.fetch<{ stores: AdminMystoreStore[] }>("/admin/mystore/stores"),
  })

  const stores = storesData?.stores ?? []
  const effectiveStoreId =
    selectedStoreId === ALL_STORES_VALUE
      ? undefined
      : stores.length === 0 || stores.some((s) => s.id === selectedStoreId)
        ? selectedStoreId
        : undefined

  const {
    data: analytics,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: [
      "mystore-admin-analytics",
      effectiveStoreId ?? ALL_STORES_VALUE,
      range,
      currency,
    ],
    queryFn: () =>
      adminApi.getAnalytics({
        storeId: effectiveStoreId,
        range,
        currency,
      }),
    refetchInterval: 30_000,
  })

  const summary = analytics?.summary ?? {
    gross_sales: 0,
    discounts: 0,
    refunds: 0,
    net_sales: 0,
    shipping: 0,
    taxes: 0,
    total_sales: 0,
    avg_order_value: 0,
    orders_count: 0,
    valid_orders_count: 0,
    canceled_orders_count: 0,
    paid_orders_count: 0,
    payment_rate: 0,
  }
  const deltas = analytics?.deltas ?? {
    gross_sales_pct: null,
    avg_order_value_pct: null,
    orders_count_pct: null,
    payment_rate_pts: null,
  }
  const seriesData = analytics?.series ?? []
  const channels = analytics?.channels ?? []
  const topProducts = analytics?.top_products ?? []
  const hasChartSales = seriesData.some(
    (point) => point.atual > 0 || point.anterior > 0
  )
  const yAxisDomain: [number, number] | [number, "auto"] = hasChartSales
    ? [0, "auto"]
    : [0, 1000]

  const activeStoreName =
    analytics?.store?.name ??
    (effectiveStoreId
      ? stores.find((s) => s.id === effectiveStoreId)?.name ?? "Loja selecionada"
      : "Todas as lojas")

  const exportCsv = () => {
    const storeSlug = analytics?.store?.slug ?? "todas-lojas"
    const rows: Array<[string, string | number]> = [
      ["Loja", activeStoreName],
      ["Período", range],
      ["Moeda", currency],
      ["Vendas brutas", summary.gross_sales],
      ["Descontos", -summary.discounts],
      ["Devoluções e cancelamentos", -summary.refunds],
      ["Vendas líquidas", summary.net_sales],
      ["Cobranças de frete", summary.shipping],
      ["Tributos", summary.taxes],
      ["Total de vendas", summary.total_sales],
      ["Pedidos", summary.orders_count],
      ["Valor médio do pedido", summary.avg_order_value],
      ["Taxa de pagamento (%)", summary.payment_rate],
    ]
    const csv = rows
      .map((r) => `${csvSafeCell(r[0])},${csvSafeCell(r[1])}`)
      .join("\n")
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `myshop-analises-${storeSlug}-${range}-${currency.toLowerCase()}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Análise"
        subtitle={`Dados reais da base de dados · ${activeStoreName}.`}
        secondaryActions={
          <div className="flex flex-wrap items-center gap-2">
            {stores.length > 0 && (
              <div className="w-48">
                <Select
                  value={effectiveStoreId ?? ALL_STORES_VALUE}
                  onValueChange={(value) => {
                    setSelectedStoreId(value)
                    if (value === ALL_STORES_VALUE) {
                      setActiveStoreId("")
                    } else {
                      setActiveStoreId(value)
                    }
                  }}
                >
                  <SelectTrigger aria-label="Filtrar análise por loja">
                    <SelectValue placeholder="Todas as lojas" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL_STORES_VALUE}>Todas as lojas</SelectItem>
                    {stores.map((store) => (
                      <SelectItem key={store.id} value={store.id}>
                        {store.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="w-40">
              <Select
                value={range}
                onValueChange={(v) => setRange(v as AnalyticsRangeKey)}
              >
                <SelectTrigger aria-label="Selecionar período">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="today">Hoje</SelectItem>
                  <SelectItem value="7d">Últimos 7 dias</SelectItem>
                  <SelectItem value="30d">Últimos 30 dias</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="w-32">
              <Select
                value={currency}
                onValueChange={(v) => setCurrency(v as "AOA" | "EUR")}
              >
                <SelectTrigger aria-label="Selecionar moeda">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="AOA">AOA (Kz)</SelectItem>
                  <SelectItem value="EUR">EUR (€)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Button
              variant="secondary"
              size="md"
              onClick={exportCsv}
              disabled={isLoading || isError}
            >
              <Download className="h-3.5 w-3.5" />
              Exportar CSV
            </Button>
          </div>
        }
      />

      {isError && (
        <ResourceCard>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-[13px] text-[var(--myshop-danger)]">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>
                {error instanceof Error
                  ? error.message
                  : "Não foi possível carregar os dados reais de análise."}
              </span>
            </div>
            <Button variant="secondary" size="sm" onClick={() => refetch()}>
              Tentar novamente
            </Button>
          </div>
        </ResourceCard>
      )}

      <div className="grid grid-cols-1 gap-6 px-1 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col gap-1.5">
          <p className="text-[12.5px] font-medium text-[var(--fg-subtle)]">
            Vendas brutas
          </p>
          {isLoading ? (
            <Skeleton className="h-8 w-32" />
          ) : (
            <div className="flex items-center gap-3">
              <MoneyDisplay
                amount={summary.gross_sales}
                currency={currency}
                className="font-display text-[22px] font-semibold tracking-[-0.02em] text-[var(--fg-base)]"
              />
              <span className="h-0.5 flex-1 rounded-full bg-[var(--myshop-brand)] opacity-75" />
            </div>
          )}
          {renderPercentDelta(deltas.gross_sales_pct)}
        </div>

        <div className="flex flex-col gap-1.5">
          <p className="text-[12.5px] font-medium text-[var(--fg-subtle)]">
            Valor médio do pedido
          </p>
          {isLoading ? (
            <Skeleton className="h-8 w-32" />
          ) : (
            <div className="flex items-center gap-3">
              <MoneyDisplay
                amount={summary.avg_order_value}
                currency={currency}
                className="font-display text-[22px] font-semibold tracking-[-0.02em] text-[var(--fg-base)]"
              />
              <span className="h-0.5 flex-1 rounded-full bg-[var(--myshop-brand)] opacity-75" />
            </div>
          )}
          {renderPercentDelta(deltas.avg_order_value_pct)}
        </div>

        <div className="flex flex-col gap-1.5">
          <p className="text-[12.5px] font-medium text-[var(--fg-subtle)]">
            Pedidos
          </p>
          {isLoading ? (
            <Skeleton className="h-8 w-20" />
          ) : (
            <div className="flex items-center gap-3">
              <span className="font-display text-[22px] font-semibold tracking-[-0.02em] text-[var(--fg-base)] tabular-nums">
                {summary.orders_count}
              </span>
              <span className="h-0.5 flex-1 rounded-full bg-[var(--myshop-brand)] opacity-75" />
            </div>
          )}
          {renderPercentDelta(deltas.orders_count_pct)}
        </div>

        <div className="flex flex-col gap-1.5">
          <p className="text-[12.5px] font-medium text-[var(--fg-subtle)]">
            Taxa de pagamento
          </p>
          {isLoading ? (
            <Skeleton className="h-8 w-24" />
          ) : (
            <div className="flex items-center gap-3">
              <span className="font-display text-[22px] font-semibold tracking-[-0.02em] text-[var(--fg-base)] tabular-nums">
                {formatPercent(summary.payment_rate)}
              </span>
              <span className="h-0.5 flex-1 rounded-full bg-[var(--myshop-brand)] opacity-75" />
            </div>
          )}
          {renderPercentDelta(deltas.payment_rate_pts, " p.p.")}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <ResourceCard
            title="Total de vendas ao longo do tempo"
            description="Comparação real entre o período selecionado e o período anterior."
            action={
              <div className="flex items-center gap-4 text-[12px] text-[var(--fg-subtle)]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[var(--myshop-brand)]" />
                  Período atual
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[var(--myshop-brand)] opacity-40" />
                  Período anterior
                </span>
              </div>
            }
          >
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
              <MoneyDisplay
                amount={summary.total_sales}
                currency={currency}
                className="font-display text-[26px] font-semibold tracking-[-0.025em] text-[var(--fg-base)]"
              />
              {!isLoading && !hasChartSales && (
                <span className="text-[12px] text-[var(--fg-subtle)]">
                  Sem vendas registadas neste período em {currency}.
                </span>
              )}
            </div>
            <div className="h-[260px] w-full">
              {isLoading ? (
                <Skeleton className="h-full w-full rounded-[12px]" />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={seriesData}>
                    <defs>
                      <linearGradient id="myshopBaseBlue" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="var(--myshop-brand)" stopOpacity={0.18} />
                        <stop offset="95%" stopColor="var(--myshop-brand)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      stroke="var(--border-base)"
                      strokeDasharray="3 3"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11.5, fill: "var(--fg-muted)" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      domain={yAxisDomain}
                      allowDecimals={false}
                      tick={{ fontSize: 11.5, fill: "var(--fg-muted)" }}
                      axisLine={false}
                      tickLine={false}
                      width={76}
                      tickFormatter={(v) => formatAoa(Number(v), currency)}
                    />
                    <Tooltip
                      formatter={(val) => formatAoa(Number(val), currency)}
                      contentStyle={{
                        borderRadius: 12,
                        border: "none",
                        backgroundColor: "var(--bg-base)",
                        color: "var(--fg-base)",
                        boxShadow: "var(--elevation-flyout)",
                        fontSize: 12,
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="anterior"
                      name="Período anterior"
                      stroke="var(--myshop-brand)"
                      strokeOpacity={0.38}
                      strokeDasharray="4 4"
                      fill="none"
                      strokeWidth={1.75}
                    />
                    <Area
                      type="monotone"
                      dataKey="atual"
                      name="Período atual"
                      stroke="var(--myshop-brand)"
                      fill="url(#myshopBaseBlue)"
                      strokeWidth={2.25}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </ResourceCard>
        </div>

        <div className="lg:col-span-4">
          <ResourceCard title="Detalhamento do total de vendas" noPadding>
            <div className="divide-y divide-[var(--border-base)] text-[13px]">
              <div className="flex items-center justify-between px-5 py-3">
                <span className="font-medium text-[var(--myshop-brand)]">
                  Vendas brutas
                </span>
                <MoneyDisplay
                  amount={summary.gross_sales}
                  currency={currency}
                  className="font-medium text-[var(--fg-base)]"
                />
              </div>
              <div className="flex items-center justify-between px-5 py-3">
                <span className="font-medium text-[var(--myshop-brand)]">
                  Descontos
                </span>
                <MoneyDisplay
                  amount={-summary.discounts}
                  currency={currency}
                  className="text-[var(--fg-subtle)]"
                />
              </div>
              <div className="flex items-center justify-between px-5 py-3">
                <span className="font-medium text-[var(--myshop-brand)]">
                  Devoluções e cancelamentos
                </span>
                <MoneyDisplay
                  amount={-summary.refunds}
                  currency={currency}
                  className="text-[var(--fg-subtle)]"
                />
              </div>
              <div className="flex items-center justify-between bg-[var(--myshop-surface-subtle)] px-5 py-3 font-medium">
                <span className="text-[var(--myshop-brand)]">Vendas líquidas</span>
                <MoneyDisplay
                  amount={summary.net_sales}
                  currency={currency}
                  className="text-[var(--fg-base)]"
                />
              </div>
              <div className="flex items-center justify-between px-5 py-3">
                <span className="font-medium text-[var(--myshop-brand)]">
                  Cobranças de frete
                </span>
                <MoneyDisplay
                  amount={summary.shipping}
                  currency={currency}
                  className="text-[var(--fg-base)]"
                />
              </div>
              <div className="flex items-center justify-between px-5 py-3">
                <span className="font-medium text-[var(--myshop-brand)]">
                  Tributos
                </span>
                <MoneyDisplay
                  amount={summary.taxes}
                  currency={currency}
                  className="text-[var(--fg-base)]"
                />
              </div>
              <div className="flex items-center justify-between rounded-b-[18px] bg-[var(--myshop-surface-subtle)] px-5 py-3.5 font-semibold">
                <span className="text-[var(--myshop-brand)]">Total de vendas</span>
                <MoneyDisplay
                  amount={summary.total_sales}
                  currency={currency}
                  className="text-[var(--fg-base)]"
                />
              </div>
            </div>
          </ResourceCard>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <ResourceCard title="Total de vendas por canal de vendas" noPadding>
          {channels.length === 0 ? (
            <div className="px-5 py-8 text-center text-[13px] text-[var(--fg-subtle)]">
              Ainda não existem vendas por canal neste período.
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-base)]">
              {channels.map((channel) => (
                <div
                  key={channel.id}
                  className="flex items-center justify-between px-5 py-3.5"
                >
                  <div>
                    <p className="text-[13px] font-medium text-[var(--fg-base)]">
                      {channel.label}
                    </p>
                    <p className="text-[12px] text-[var(--fg-subtle)] tabular-nums">
                      {channel.orders_count} pedido(s) · {channel.detail}
                    </p>
                  </div>
                  <MoneyDisplay
                    amount={channel.total}
                    currency={currency}
                    className="font-semibold text-[var(--fg-base)]"
                  />
                </div>
              ))}
            </div>
          )}
        </ResourceCard>

        <ResourceCard title="Total de vendas por produto" noPadding>
          {topProducts.length === 0 ? (
            <div className="px-5 py-8 text-center text-[13px] text-[var(--fg-subtle)]">
              Nenhum produto vendido neste período.
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-base)]">
              {topProducts.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 px-5 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium text-[var(--fg-base)]">
                      {item.title}
                    </p>
                    <p className="text-[12px] text-[var(--fg-subtle)] tabular-nums">
                      {item.units} unidade(s) vendida(s)
                    </p>
                  </div>
                  <MoneyDisplay
                    amount={item.revenue}
                    currency={currency}
                    className="font-semibold text-[var(--fg-base)]"
                  />
                </div>
              ))}
            </div>
          )}
        </ResourceCard>
      </div>
    </div>
  )
}

export const config = defineRouteConfig({
  label: "Análise",
  icon: BarChart3,
  rank: 8,
})

export default AnalyticsPage
