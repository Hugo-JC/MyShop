export type AnalyticsRange = "today" | "7d" | "30d"

export type AnalyticsOrderItemInput = {
  id?: string
  product_id?: string | null
  title?: string | null
  quantity?: number | string | null
  unit_price?: number | string | null
  total?: number | string | null
}

export type AnalyticsOrderInput = {
  id: string
  display_id?: number | null
  status?: string | null
  payment_status?: string | null
  currency_code?: string | null
  total?: number | string | null
  subtotal?: number | string | null
  item_subtotal?: number | string | null
  discount_total?: number | string | null
  shipping_total?: number | string | null
  tax_total?: number | string | null
  sales_channel_id?: string | null
  metadata?: Record<string, unknown> | null
  created_at?: string | Date | null
  items?: AnalyticsOrderItemInput[] | null
}

export type AnalyticsSeriesPoint = {
  key: string
  label: string
  atual: number
  anterior: number
  orders_atual: number
  orders_anterior: number
}

export type AnalyticsChannelRow = {
  id: string
  label: string
  detail: string
  orders_count: number
  total: number
}

export type AnalyticsTopProductRow = {
  id: string
  title: string
  units: number
  revenue: number
}

export type AnalyticsSummary = {
  gross_sales: number
  discounts: number
  refunds: number
  net_sales: number
  shipping: number
  taxes: number
  total_sales: number
  avg_order_value: number
  orders_count: number
  valid_orders_count: number
  canceled_orders_count: number
  paid_orders_count: number
  payment_rate: number
}

export type AnalyticsDeltas = {
  gross_sales_pct: number | null
  avg_order_value_pct: number | null
  orders_count_pct: number | null
  payment_rate_pts: number | null
}

export type AnalyticsResult = {
  range: AnalyticsRange
  currency: string
  has_data: boolean
  available_currencies: string[]
  summary: AnalyticsSummary
  previous_summary: AnalyticsSummary
  deltas: AnalyticsDeltas
  series: AnalyticsSeriesPoint[]
  channels: AnalyticsChannelRow[]
  top_products: AnalyticsTopProductRow[]
}

const DAY_MS = 24 * 60 * 60 * 1000
const HOUR_MS = 60 * 60 * 1000

const WEEKDAYS_PT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"]

function toFiniteNumber(value: unknown): number {
  const num = Number(value ?? 0)
  return Number.isFinite(num) ? num : 0
}

function roundMoney(value: number, currency: string): number {
  if (currency.toUpperCase() === "AOA") {
    return Math.round(value)
  }
  return Math.round(value * 100) / 100
}

function parseDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

function formatDayLabel(date: Date): string {
  const day = String(date.getDate()).padStart(2, "0")
  const month = String(date.getMonth() + 1).padStart(2, "0")
  return `${day}/${month}`
}

function getBucketDefinitions(range: AnalyticsRange, now: Date): {
  currentStart: Date
  currentEnd: Date
  previousStart: Date
  previousEnd: Date
  buckets: Array<{ key: string; label: string; startMs: number; endMs: number }>
  prevBuckets: Array<{ startMs: number; endMs: number }>
} {
  const todayStart = startOfLocalDay(now)

  if (range === "today") {
    const currentStart = todayStart
    const currentEnd = new Date(todayStart.getTime() + DAY_MS)
    const previousStart = new Date(todayStart.getTime() - DAY_MS)
    const previousEnd = todayStart

    // 8 three-hour buckets covering the full 24h day so no real order is dropped
    const buckets: Array<{ key: string; label: string; startMs: number; endMs: number }> = []
    const prevBuckets: Array<{ startMs: number; endMs: number }> = []
    for (let hour = 0; hour < 24; hour += 3) {
      const s = currentStart.getTime() + hour * HOUR_MS
      const e = s + 3 * HOUR_MS
      buckets.push({
        key: `h${String(hour).padStart(2, "0")}`,
        label: `${String(hour).padStart(2, "0")}:00`,
        startMs: s,
        endMs: e,
      })
      const ps = previousStart.getTime() + hour * HOUR_MS
      prevBuckets.push({ startMs: ps, endMs: ps + 3 * HOUR_MS })
    }
    return { currentStart, currentEnd, previousStart, previousEnd, buckets, prevBuckets }
  }

  if (range === "7d") {
    const currentStart = new Date(todayStart.getTime() - 6 * DAY_MS)
    const currentEnd = new Date(todayStart.getTime() + DAY_MS)
    const previousStart = new Date(currentStart.getTime() - 7 * DAY_MS)
    const previousEnd = currentStart

    const buckets: Array<{ key: string; label: string; startMs: number; endMs: number }> = []
    const prevBuckets: Array<{ startMs: number; endMs: number }> = []
    for (let i = 0; i < 7; i += 1) {
      const d = new Date(currentStart.getTime() + i * DAY_MS)
      const pd = new Date(previousStart.getTime() + i * DAY_MS)
      buckets.push({
        key: d.toISOString().slice(0, 10),
        label: WEEKDAYS_PT[d.getDay()] ?? formatDayLabel(d),
        startMs: d.getTime(),
        endMs: d.getTime() + DAY_MS,
      })
      prevBuckets.push({
        startMs: pd.getTime(),
        endMs: pd.getTime() + DAY_MS,
      })
    }
    return { currentStart, currentEnd, previousStart, previousEnd, buckets, prevBuckets }
  }

  // 30d: 6 five-day buckets covering the full 30 days
  const currentStart = new Date(todayStart.getTime() - 29 * DAY_MS)
  const currentEnd = new Date(todayStart.getTime() + DAY_MS)
  const previousStart = new Date(currentStart.getTime() - 30 * DAY_MS)
  const previousEnd = currentStart

  const buckets: Array<{ key: string; label: string; startMs: number; endMs: number }> = []
  const prevBuckets: Array<{ startMs: number; endMs: number }> = []
  for (let i = 0; i < 6; i += 1) {
    const start = new Date(currentStart.getTime() + i * 5 * DAY_MS)
    const end = new Date(start.getTime() + 5 * DAY_MS)
    const pStart = new Date(previousStart.getTime() + i * 5 * DAY_MS)
    const pEnd = new Date(pStart.getTime() + 5 * DAY_MS)
    buckets.push({
      key: start.toISOString().slice(0, 10),
      label: formatDayLabel(start),
      startMs: start.getTime(),
      endMs: end.getTime(),
    })
    prevBuckets.push({
      startMs: pStart.getTime(),
      endMs: pEnd.getTime(),
    })
  }
  return { currentStart, currentEnd, previousStart, previousEnd, buckets, prevBuckets }
}

function getOrderGrossAmount(order: AnalyticsOrderInput): number {
  const itemSubtotal = toFiniteNumber(order.item_subtotal)
  if (itemSubtotal > 0) return itemSubtotal
  const subtotal = toFiniteNumber(order.subtotal)
  if (subtotal > 0) return subtotal
  if (Array.isArray(order.items) && order.items.length > 0) {
    const itemsSum = order.items.reduce((acc, item) => {
      const lineTotal = toFiniteNumber(item.total)
      if (lineTotal > 0) return acc + lineTotal
      return acc + toFiniteNumber(item.unit_price) * Math.max(0, toFiniteNumber(item.quantity))
    }, 0)
    if (itemsSum > 0) return itemsSum
  }
  // Fallback only when order record lacks subtotal/item fields
  const total = toFiniteNumber(order.total)
  const shipping = toFiniteNumber(order.shipping_total)
  const tax = toFiniteNumber(order.tax_total)
  const discount = toFiniteNumber(order.discount_total)
  const reconstructed = total - shipping - tax + discount
  return reconstructed > 0 ? reconstructed : total
}

function getOrderTotalAmount(order: AnalyticsOrderInput): number {
  return Math.max(0, toFiniteNumber(order.total))
}

function isCanceledOrder(order: AnalyticsOrderInput): boolean {
  const status = String(order.status ?? "").toLowerCase()
  const paymentStatus = String(order.payment_status ?? "").toLowerCase()
  return status === "canceled" || status === "cancelled" || paymentStatus === "refunded"
}

function isPaidOrder(order: AnalyticsOrderInput): boolean {
  const ps = String(order.payment_status ?? "").toLowerCase()
  return ps === "captured" || ps === "partially_captured"
}

function summarizeOrders(
  orders: AnalyticsOrderInput[],
  currency: string
): AnalyticsSummary {
  const valid = orders.filter((o) => !isCanceledOrder(o))
  const canceled = orders.filter((o) => isCanceledOrder(o))

  const grossRaw = valid.reduce((acc, o) => acc + getOrderGrossAmount(o), 0)
  const discountsRaw = valid.reduce((acc, o) => acc + Math.max(0, toFiniteNumber(o.discount_total)), 0)
  const refundsRaw = canceled.reduce((acc, o) => acc + getOrderTotalAmount(o), 0)
  const shippingRaw = valid.reduce((acc, o) => acc + Math.max(0, toFiniteNumber(o.shipping_total)), 0)
  const taxesRaw = valid.reduce((acc, o) => acc + Math.max(0, toFiniteNumber(o.tax_total)), 0)
  const totalRaw = valid.reduce((acc, o) => acc + getOrderTotalAmount(o), 0)
  const netRaw = Math.max(0, grossRaw - discountsRaw)
  const avgRaw = valid.length > 0 ? totalRaw / valid.length : 0
  const paidCount = valid.filter(isPaidOrder).length
  const paymentRate = valid.length > 0 ? (paidCount / valid.length) * 100 : 0

  return {
    gross_sales: roundMoney(grossRaw, currency),
    discounts: roundMoney(discountsRaw, currency),
    refunds: roundMoney(refundsRaw, currency),
    net_sales: roundMoney(netRaw, currency),
    shipping: roundMoney(shippingRaw, currency),
    taxes: roundMoney(taxesRaw, currency),
    total_sales: roundMoney(totalRaw, currency),
    avg_order_value: roundMoney(avgRaw, currency),
    orders_count: orders.length,
    valid_orders_count: valid.length,
    canceled_orders_count: canceled.length,
    paid_orders_count: paidCount,
    payment_rate: Math.round(paymentRate * 10) / 10,
  }
}

function percentDelta(current: number, previous: number): number | null {
  if (previous <= 0) return null
  return Math.round(((current - previous) / previous) * 1000) / 10
}

function classifyOrderChannel(
  order: AnalyticsOrderInput,
  channelNamesById: Record<string, string>
): { id: string; label: string; detail: string } {
  const meta = order.metadata ?? {}
  const origin = typeof meta.origin === "string" ? meta.origin.toLowerCase() : ""
  const source = typeof meta.source === "string" ? meta.source.toLowerCase() : ""
  const isDraft =
    origin === "draft_order" ||
    source === "draft_order" ||
    meta.is_draft_order === true

  if (isDraft) {
    return {
      id: "draft_orders",
      label: "Pedidos em Rascunho",
      detail: "Venda assistida e encomendas manuais",
    }
  }

  if (origin === "whatsapp" || source === "whatsapp") {
    return {
      id: "whatsapp",
      label: "WhatsApp",
      detail: "Pedidos iniciados ou fechados por WhatsApp",
    }
  }

  if (order.sales_channel_id) {
    const channelName = channelNamesById[order.sales_channel_id]
    return {
      id: order.sales_channel_id,
      label: channelName || "Loja Virtual",
      detail: "Canal de vendas associado à loja",
    }
  }

  return {
    id: "unspecified",
    label: "Sem canal associado",
    detail: "Pedidos sem canal registado",
  }
}

export function getAnalyticsDateWindow(range: AnalyticsRange, now = new Date()): {
  previousStart: Date
  currentEnd: Date
} {
  const { previousStart, currentEnd } = getBucketDefinitions(range, now)
  return { previousStart, currentEnd }
}

export function computeStoreAnalytics(params: {
  orders: AnalyticsOrderInput[]
  range: AnalyticsRange
  currency: string
  channelNamesById?: Record<string, string>
  now?: Date
}): AnalyticsResult {
  const currency = params.currency.toUpperCase()
  const now = params.now ?? new Date()
  const channelNamesById = params.channelNamesById ?? {}
  const { currentStart, currentEnd, previousStart, previousEnd, buckets, prevBuckets } =
    getBucketDefinitions(params.range, now)

  const currencySet = new Set<string>()
  for (const order of params.orders) {
    if (order.currency_code) {
      currencySet.add(order.currency_code.toUpperCase())
    }
  }

  const currencyMatchedOrders = params.orders.filter(
    (order) => (order.currency_code ?? "AOA").toUpperCase() === currency
  )

  const currentOrders: Array<{ order: AnalyticsOrderInput; ts: number }> = []
  const previousOrders: Array<{ order: AnalyticsOrderInput; ts: number }> = []

  for (const order of currencyMatchedOrders) {
    const createdAt = parseDate(order.created_at)
    if (!createdAt) continue
    const ts = createdAt.getTime()
    if (ts >= currentStart.getTime() && ts < currentEnd.getTime()) {
      currentOrders.push({ order, ts })
    } else if (ts >= previousStart.getTime() && ts < previousEnd.getTime()) {
      previousOrders.push({ order, ts })
    }
  }

  const summary = summarizeOrders(
    currentOrders.map((entry) => entry.order),
    currency
  )
  const previousSummary = summarizeOrders(
    previousOrders.map((entry) => entry.order),
    currency
  )

  const deltas: AnalyticsDeltas = {
    gross_sales_pct: percentDelta(summary.gross_sales, previousSummary.gross_sales),
    avg_order_value_pct: percentDelta(
      summary.avg_order_value,
      previousSummary.avg_order_value
    ),
    orders_count_pct: percentDelta(summary.orders_count, previousSummary.orders_count),
    payment_rate_pts:
      previousSummary.valid_orders_count > 0
        ? Math.round((summary.payment_rate - previousSummary.payment_rate) * 10) / 10
        : null,
  }

  const series: AnalyticsSeriesPoint[] = buckets.map((bucket, idx) => {
    const prevBucket = prevBuckets[idx]
    let atual = 0
    let ordersAtual = 0
    for (const entry of currentOrders) {
      if (entry.ts >= bucket.startMs && entry.ts < bucket.endMs) {
        ordersAtual += 1
        if (!isCanceledOrder(entry.order)) {
          atual += getOrderTotalAmount(entry.order)
        }
      }
    }

    let anterior = 0
    let ordersAnterior = 0
    if (prevBucket) {
      for (const entry of previousOrders) {
        if (entry.ts >= prevBucket.startMs && entry.ts < prevBucket.endMs) {
          ordersAnterior += 1
          if (!isCanceledOrder(entry.order)) {
            anterior += getOrderTotalAmount(entry.order)
          }
        }
      }
    }

    return {
      key: bucket.key,
      label: bucket.label,
      atual: roundMoney(atual, currency),
      anterior: roundMoney(anterior, currency),
      orders_atual: ordersAtual,
      orders_anterior: ordersAnterior,
    }
  })

  const channelMap = new Map<string, AnalyticsChannelRow>()
  const productMap = new Map<string, AnalyticsTopProductRow>()

  for (const { order } of currentOrders) {
    if (isCanceledOrder(order)) continue

    const channel = classifyOrderChannel(order, channelNamesById)
    const existingChannel = channelMap.get(channel.id) ?? {
      id: channel.id,
      label: channel.label,
      detail: channel.detail,
      orders_count: 0,
      total: 0,
    }
    existingChannel.orders_count += 1
    existingChannel.total = roundMoney(
      existingChannel.total + getOrderTotalAmount(order),
      currency
    )
    channelMap.set(channel.id, existingChannel)

    if (Array.isArray(order.items)) {
      for (const item of order.items) {
        const qty = Math.max(0, toFiniteNumber(item.quantity))
        if (qty <= 0) continue
        const key = item.product_id || item.title || item.id || "item"
        const title = item.title?.trim() || "Produto"
        const lineRevenue =
          toFiniteNumber(item.total) > 0
            ? toFiniteNumber(item.total)
            : toFiniteNumber(item.unit_price) * qty

        const existingProduct = productMap.get(key) ?? {
          id: key,
          title,
          units: 0,
          revenue: 0,
        }
        existingProduct.units += qty
        existingProduct.revenue = roundMoney(existingProduct.revenue + lineRevenue, currency)
        productMap.set(key, existingProduct)
      }
    }
  }

  const channels = Array.from(channelMap.values()).sort((a, b) => b.total - a.total)
  const topProducts = Array.from(productMap.values())
    .sort((a, b) => b.revenue - a.revenue || b.units - a.units)
    .slice(0, 6)

  return {
    range: params.range,
    currency,
    has_data: currentOrders.length > 0 || previousOrders.length > 0,
    available_currencies: Array.from(currencySet).sort(),
    summary,
    previous_summary: previousSummary,
    deltas,
    series,
    channels,
    top_products: topProducts,
  }
}

export function neutralizeCsvCell(value: string | number): string {
  const str = String(value)
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`
  }
  return safe
}
