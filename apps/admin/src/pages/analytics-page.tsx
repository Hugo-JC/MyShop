import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { BarChart3 } from "lucide-react"
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { MoneyDisplay } from "@/components/shared/money-display"
import { PageHeader } from "@/components/shared/page-header"
import { ResourceCard } from "@/components/shared/resource-card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { adminApi } from "@/lib/sdk"
import { formatMoney } from "@/lib/utils"

export function AnalyticsPage() {
  const [period, setPeriod] = useState("30")
  const [currency, setCurrency] = useState("aoa")

  const { data: orders = [] } = useQuery({
    queryKey: ["orders"],
    queryFn: () => adminApi.listOrders(),
  })

  const stats = useMemo(() => {
    const days = Number(period)
    const cutoff = Date.now() - days * 86_400_000

    const matchingOrders = orders.filter((o) => {
      const ts = new Date(o.created_at).getTime()
      const matchesTime = Number.isNaN(ts) || ts >= cutoff
      const matchesCurr = o.currency_code.toLowerCase() === currency
      return matchesTime && matchesCurr && o.status !== "canceled"
    })

    const grossSales = matchingOrders.reduce((s, o) => s + o.subtotal, 0)
    const discounts = matchingOrders.reduce((s, o) => s + o.discount_total, 0)
    const shipping = matchingOrders.reduce((s, o) => s + o.shipping_total, 0)
    const taxes = matchingOrders.reduce((s, o) => s + o.tax_total, 0)
    const totalSales = matchingOrders.reduce((s, o) => s + o.total, 0)
    const avgOrder =
      matchingOrders.length > 0 ? totalSales / matchingOrders.length : 0
    const paidCount = matchingOrders.filter(
      (o) => o.payment_status === "captured"
    ).length
    const paidRate =
      matchingOrders.length > 0
        ? Math.round((paidCount / matchingOrders.length) * 100)
        : 0

    // Group daily series from actual orders
    const dayBuckets = new Map<string, number>()
    for (let i = Math.min(days, 14) - 1; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86_400_000)
      const label = d.toLocaleDateString("pt-PT", {
        day: "2-digit",
        month: "short",
      })
      dayBuckets.set(label, 0)
    }

    matchingOrders.forEach((o) => {
      const d = new Date(o.created_at)
      const label = d.toLocaleDateString("pt-PT", {
        day: "2-digit",
        month: "short",
      })
      if (dayBuckets.has(label)) {
        dayBuckets.set(label, (dayBuckets.get(label) || 0) + o.total)
      }
    })

    const chartData = Array.from(dayBuckets.entries()).map(([date, total]) => ({
      date,
      total,
    }))

    // Top products from real order items
    const productMap = new Map<string, { title: string; qty: number; revenue: number }>()
    matchingOrders.forEach((o) => {
      o.items.forEach((item) => {
        const current = productMap.get(item.title) ?? {
          title: item.title,
          qty: 0,
          revenue: 0,
        }
        current.qty += item.quantity
        current.revenue += item.total
        productMap.set(item.title, current)
      })
    })
    const topProducts = Array.from(productMap.values()).sort(
      (a, b) => b.revenue - a.revenue
    )

    return {
      ordersCount: matchingOrders.length,
      grossSales,
      discounts,
      shipping,
      taxes,
      totalSales,
      avgOrder,
      paidRate,
      chartData,
      topProducts,
    }
  }, [orders, period, currency])

  return (
    <div className="space-y-5">
      <PageHeader
        title="Análises"
        subtitle="Métricas comerciais calculadas a partir dos pedidos registados."
        icon={<BarChart3 className="h-4 w-4" strokeWidth={1.75} />}
        actions={
          <div className="flex items-center gap-2">
            <div className="w-40">
              <Select value={period} onValueChange={setPeriod}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">Hoje</SelectItem>
                  <SelectItem value="7">Últimos 7 dias</SelectItem>
                  <SelectItem value="30">Últimos 30 dias</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="w-28">
              <Select value={currency} onValueChange={setCurrency}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="aoa">AOA (Kz)</SelectItem>
                  <SelectItem value="eur">EUR (€)</SelectItem>
                  <SelectItem value="usd">USD ($)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-border-base bg-surface p-4">
          <p className="text-[12px] text-fg-subtle">Total de vendas</p>
          <p className="mt-1 text-[20px] font-semibold text-fg-base">
            <MoneyDisplay amount={stats.totalSales} currencyCode={currency} />
          </p>
        </div>
        <div className="rounded-xl border border-border-base bg-surface p-4">
          <p className="text-[12px] text-fg-subtle">Valor médio do pedido</p>
          <p className="mt-1 text-[20px] font-semibold text-fg-base">
            <MoneyDisplay amount={stats.avgOrder} currencyCode={currency} />
          </p>
        </div>
        <div className="rounded-xl border border-border-base bg-surface p-4">
          <p className="text-[12px] text-fg-subtle">Pedidos no período</p>
          <p className="mt-1 text-[20px] font-semibold text-fg-base tabular-nums">
            {stats.ordersCount}
          </p>
        </div>
        <div className="rounded-xl border border-border-base bg-surface p-4">
          <p className="text-[12px] text-fg-subtle">Taxa de captura</p>
          <p className="mt-1 text-[20px] font-semibold text-fg-base tabular-nums">
            {stats.paidRate}%
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <ResourceCard
          title="Evolução de vendas ao longo do tempo"
          className="lg:col-span-2"
        >
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={stats.chartData}
                margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#005BD3" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#005BD3" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#EBEBEB" vertical={false} />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11, fill: "#616161" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "#616161" }}
                  axisLine={false}
                  tickLine={false}
                  width={60}
                />
                <Tooltip
                  formatter={(value: number) => [
                    formatMoney(value, currency),
                    "Vendas",
                  ]}
                  contentStyle={{
                    borderRadius: "10px",
                    border: "1px solid #E3E3E3",
                    fontSize: "12px",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="total"
                  stroke="#005BD3"
                  strokeWidth={2}
                  fill="url(#salesFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </ResourceCard>

        <ResourceCard title="Detalhamento financeiro">
          <div className="divide-y divide-border-subtle text-[13px]">
            <div className="flex justify-between py-2.5 first:pt-0">
              <span className="text-fg-subtle">Vendas brutas</span>
              <MoneyDisplay amount={stats.grossSales} currencyCode={currency} />
            </div>
            <div className="flex justify-between py-2.5">
              <span className="text-fg-subtle">Descontos</span>
              <span className="text-[#8E1F0B]">
                -
                <MoneyDisplay
                  amount={stats.discounts}
                  currencyCode={currency}
                />
              </span>
            </div>
            <div className="flex justify-between py-2.5">
              <span className="text-fg-subtle">Vendas líquidas</span>
              <MoneyDisplay
                amount={stats.grossSales - stats.discounts}
                currencyCode={currency}
              />
            </div>
            <div className="flex justify-between py-2.5">
              <span className="text-fg-subtle">Frete cobrado</span>
              <MoneyDisplay amount={stats.shipping} currencyCode={currency} />
            </div>
            <div className="flex justify-between py-2.5">
              <span className="text-fg-subtle">Impostos</span>
              <MoneyDisplay amount={stats.taxes} currencyCode={currency} />
            </div>
            <div className="flex justify-between pt-3 font-semibold text-fg-base">
              <span>Total de vendas</span>
              <MoneyDisplay amount={stats.totalSales} currencyCode={currency} />
            </div>
          </div>
        </ResourceCard>
      </div>

      <ResourceCard title="Produtos mais vendidos no período">
        {stats.topProducts.length > 0 ? (
          <div className="divide-y divide-border-subtle text-[13px]">
            {stats.topProducts.map((item) => (
              <div
                key={item.title}
                className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0"
              >
                <span className="font-medium text-fg-base">{item.title}</span>
                <div className="flex items-center gap-6">
                  <span className="tabular-nums text-fg-subtle">
                    {item.qty} un.
                  </span>
                  <span className="font-medium text-fg-base">
                    <MoneyDisplay amount={item.revenue} currencyCode={currency} />
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-[13px] text-fg-subtle">
            Sem itens vendidos nesta moeda para o intervalo selecionado.
          </p>
        )}
      </ResourceCard>
    </div>
  )
}
