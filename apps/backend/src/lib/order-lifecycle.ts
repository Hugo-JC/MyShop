import { buildWhatsAppDeepLink, tryNormalizeWhatsAppDigits } from "./phone"

export type OrderLifecycleStage =
  | "new_whatsapp"
  | "awaiting_payment"
  | "in_progress"
  | "delivered_unpaid"
  | "completed"
  | "canceled"

export type OrderLifecycleSnapshot = {
  id: string
  display_id?: number | string | null
  status?: string | null
  payment_status?: string | null
  fulfillment_status?: string | null
  total?: number | null
  currency_code?: string | null
  created_at?: string | Date | null
  metadata?: Record<string, unknown> | null
  shipping_address?: {
    first_name?: string | null
    last_name?: string | null
    phone?: string | null
    address_1?: string | null
    city?: string | null
    province?: string | null
  } | null
  items?: Array<{
    id?: string | null
    title?: string | null
    quantity?: number | null
    unit_price?: number | null
  }> | null
  fulfillments?: Array<{
    id?: string | null
    shipped_at?: string | Date | null
    delivered_at?: string | Date | null
    canceled_at?: string | Date | null
  }> | null
  payment_collections?: Array<{
    id?: string | null
    status?: string | null
    amount?: number | null
    payments?: Array<{
      id?: string | null
      provider_id?: string | null
      captured_at?: string | Date | null
      amount?: number | null
    }> | null
  }> | null
}

export type OrderCompletionPlan = {
  stage: OrderLifecycleStage
  isPaid: boolean
  isFulfilled: boolean
  isDelivered: boolean
  isCompleted: boolean
  isCanceled: boolean
  needsPaymentCapture: boolean
  needsFulfillment: boolean
  needsShipment: boolean
  needsDeliveryMark: boolean
  needsOrderComplete: boolean
  pendingPaymentIds: string[]
  fulfillmentIdsToDeliver: string[]
  fulfillmentIdsToShip: string[]
}

const PAID_STATUSES = new Set(["captured", "partially_captured"])
const FULFILLED_STATUSES = new Set([
  "fulfilled",
  "partially_fulfilled",
  "shipped",
  "partially_shipped",
  "delivered",
  "partially_delivered",
])

const SIMPLE_ALERT_EMAIL_PATTERN = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/

function safeFiniteNumber(value: unknown, fallback = 0): number {
  const numeric = typeof value === "number" ? value : Number(value)
  return Number.isFinite(numeric) ? numeric : fallback
}

function safePositiveInt(value: unknown, fallback = 1): number {
  const numeric = Math.trunc(safeFiniteNumber(value, fallback))
  return numeric >= 1 ? numeric : fallback
}

function sanitizeWhatsAppLine(value: unknown, maxLen: number): string {
  if (typeof value !== "string") return ""
  return value.replace(/[\r\n\t]+/g, " ").replace(/\s{2,}/g, " ").trim().slice(0, maxLen)
}

export function formatOrderMoney(amount?: number | null, currencyCode = "aoa"): string {
  const numeric = safeFiniteNumber(amount, 0)
  const code = (typeof currencyCode === "string" ? currencyCode : "aoa").trim().toUpperCase() || "AOA"
  if (code === "AOA") {
    return `${Math.round(numeric).toLocaleString("pt-PT")} Kz`
  }
  try {
    return new Intl.NumberFormat("pt-PT", {
      style: "currency",
      currency: code,
    }).format(numeric)
  } catch {
    return `${numeric} ${code}`
  }
}

export function isWhatsAppChannelOrder(order: OrderLifecycleSnapshot): boolean {
  const channel = order.metadata?.order_channel
  return typeof channel === "string" && channel.trim().toLowerCase() === "whatsapp"
}

export function computeOrderCompletionPlan(
  order: OrderLifecycleSnapshot
): OrderCompletionPlan {
  const status = String(order.status ?? "").trim().toLowerCase()
  const paymentStatus = String(order.payment_status ?? "").trim().toLowerCase()
  const fulfillmentStatus = String(order.fulfillment_status ?? "")
    .trim()
    .toLowerCase()

  const isCanceled = status === "canceled" || status === "cancelled"
  const isCompleted = status === "completed"

  const activeFulfillments = (order.fulfillments ?? []).filter(
    (f) => Boolean(f?.id) && !f?.canceled_at
  )
  const pendingPaymentIds: string[] = []
  let hasCapturedPayment = PAID_STATUSES.has(paymentStatus)

  for (const collection of order.payment_collections ?? []) {
    for (const payment of collection?.payments ?? []) {
      if (!payment?.id) continue
      if (payment.captured_at) {
        hasCapturedPayment = true
      } else {
        pendingPaymentIds.push(payment.id)
      }
    }
  }

  const isPaid = hasCapturedPayment || paymentStatus === "captured"
  const hasFulfillment =
    activeFulfillments.length > 0 || FULFILLED_STATUSES.has(fulfillmentStatus)
  const fulfillmentIdsToShip = activeFulfillments
    .filter((f) => Boolean(f.id) && !f.shipped_at && !f.delivered_at)
    .map((f) => String(f.id))
  const fulfillmentIdsToDeliver = activeFulfillments
    .filter((f) => Boolean(f.id) && !f.delivered_at)
    .map((f) => String(f.id))
  const isDelivered =
    fulfillmentStatus === "delivered" ||
    (activeFulfillments.length > 0 && fulfillmentIdsToDeliver.length === 0)

  let stage: OrderLifecycleStage
  if (isCanceled) {
    stage = "canceled"
  } else if (isCompleted || (isPaid && isDelivered)) {
    stage = "completed"
  } else if (isDelivered && !isPaid) {
    stage = "delivered_unpaid"
  } else if (hasFulfillment) {
    stage = "in_progress"
  } else if (isWhatsAppChannelOrder(order)) {
    stage = "new_whatsapp"
  } else {
    stage = "awaiting_payment"
  }

  return {
    stage,
    isPaid,
    isFulfilled: hasFulfillment,
    isDelivered,
    isCompleted,
    isCanceled,
    needsPaymentCapture: !isCanceled && !isPaid && pendingPaymentIds.length > 0,
    needsFulfillment: !isCanceled && !hasFulfillment && (order.items?.length ?? 0) > 0,
    needsShipment: !isCanceled && fulfillmentIdsToShip.length > 0,
    needsDeliveryMark: !isCanceled && !isDelivered && fulfillmentIdsToDeliver.length > 0,
    needsOrderComplete: !isCanceled && !isCompleted,
    pendingPaymentIds,
    fulfillmentIdsToShip,
    fulfillmentIdsToDeliver,
  }
}

export function resolveStoreWhatsAppNumber(
  settings?: Record<string, unknown> | null,
  fallbackEnvPhone?: string | null
): string | null {
  const candidates = [
    settings?.whatsapp_phone,
    settings?.contact_whatsapp,
    settings?.contact_phone,
    settings?.support_phone,
    fallbackEnvPhone,
  ]

  for (const candidate of candidates) {
    if (typeof candidate === "string") {
      const digits = tryNormalizeWhatsAppDigits(candidate)
      if (digits) return digits
    }
  }
  return null
}

export function resolveStoreWhatsAppAlertRecipients(
  settings?: Record<string, unknown> | null,
  fallbackEnvPhone?: string | null
): {
  phone: string | null
  email: string | null
} {
  const phone = resolveStoreWhatsAppNumber(settings, fallbackEnvPhone)
  const rawEmail =
    typeof settings?.alert_email === "string"
      ? settings.alert_email.trim()
      : typeof settings?.contact_email === "string"
        ? settings.contact_email.trim()
        : ""
  const email =
    rawEmail && rawEmail.length <= 254 && SIMPLE_ALERT_EMAIL_PATTERN.test(rawEmail)
      ? rawEmail
      : null
  return { phone, email }
}

export function formatMerchantNewOrderAlert(
  order: OrderLifecycleSnapshot,
  storeName: string
): string {
  const orderRef = order.display_id ? `#${order.display_id}` : order.id
  const customerName = [
    order.shipping_address?.first_name,
    order.shipping_address?.last_name,
  ]
    .filter(Boolean)
    .join(" ")
    .trim()
  const customerPhone = order.shipping_address?.phone?.trim() || "Não indicado"
  const city = [order.shipping_address?.city, order.shipping_address?.province]
    .filter(Boolean)
    .join(", ")
    .trim()
  const totalText = formatOrderMoney(order.total, order.currency_code || "aoa")
  const channelLabel = isWhatsAppChannelOrder(order) ? "WhatsApp" : "Loja Online"
  const itemsCount = (order.items ?? []).reduce(
    (sum, item) => sum + safePositiveInt(item?.quantity, 1),
    0
  )

  return [
    `*NOVO PEDIDO ${orderRef} — ${storeName}*`,
    `Canal: ${channelLabel}`,
    `Cliente: ${customerName || "Cliente"}`,
    `Contacto: ${customerPhone}`,
    city ? `Local de entrega: ${city}` : null,
    itemsCount > 0 ? `Artigos: ${itemsCount}` : null,
    `Total: ${totalText}`,
    `Abra o painel Admin para confirmar, acompanhar a entrega e concluir o pedido.`,
  ]
    .filter(Boolean)
    .join("\n")
}

export function buildCustomerWhatsAppOrderText(input: {
  storeName: string
  orderRef?: string | null
  customerName: string
  customerPhone: string
  customerEmail?: string | null
  addressLine: string
  city: string
  province?: string | null
  deliveryNotes?: string | null
  currencyCode?: string | null
  total?: number | null
  items: Array<{
    title: string
    variantTitle?: string | null
    quantity: number
    unitPrice?: number | null
    total?: number | null
  }>
}): { message: string; buildLink: (merchantPhone?: string | null) => string | null } {
  const currency = (input.currencyCode || "aoa").toLowerCase()
  const lines: string[] = [
    `Olá ${input.storeName}! Quero confirmar o meu pedido${input.orderRef ? ` (${input.orderRef})` : ""}:`,
    "",
    "*Produtos:*",
  ]

  for (const item of input.items.slice(0, 30)) {
    const qty = safePositiveInt(item.quantity, 1)
    const cleanTitle = sanitizeWhatsAppLine(item.title, 140) || "Produto"
    const cleanVariant = sanitizeWhatsAppLine(item.variantTitle, 80)
    const variantSuffix =
      cleanVariant && cleanVariant !== "Default Variant"
        ? ` (${cleanVariant})`
        : ""
    const hasFiniteTotal = typeof item.total === "number" && Number.isFinite(item.total)
    const hasFiniteUnit = typeof item.unitPrice === "number" && Number.isFinite(item.unitPrice)
    const lineAmount = hasFiniteTotal
      ? formatOrderMoney(item.total, currency)
      : hasFiniteUnit
        ? formatOrderMoney(item.unitPrice! * qty, currency)
        : ""
    lines.push(`• ${qty}x ${cleanTitle}${variantSuffix}${lineAmount ? ` — ${lineAmount}` : ""}`)
  }

  if (typeof input.total === "number" && Number.isFinite(input.total)) {
    lines.push("")
    lines.push(`*Total estimado: ${formatOrderMoney(input.total, currency)}*`)
  }

  const customerName = sanitizeWhatsAppLine(input.customerName, 120)
  const customerPhone = sanitizeWhatsAppLine(input.customerPhone, 40)
  const customerEmail = sanitizeWhatsAppLine(input.customerEmail, 160)
  const addressLine = sanitizeWhatsAppLine(input.addressLine, 240)
  const city = sanitizeWhatsAppLine(input.city, 100)
  const province = sanitizeWhatsAppLine(input.province, 100)
  const deliveryNotes = sanitizeWhatsAppLine(input.deliveryNotes, 400)

  lines.push("")
  lines.push("*Dados para entrega e contacto:*")
  lines.push(`Nome: ${customerName}`)
  lines.push(`Telefone/WhatsApp: ${customerPhone}`)
  if (customerEmail) {
    lines.push(`E-mail: ${customerEmail}`)
  }
  lines.push(`Morada: ${addressLine}`)
  lines.push(`Cidade/Município: ${city}${province ? `, ${province}` : ""}`)
  if (deliveryNotes) {
    lines.push(`Notas: ${deliveryNotes}`)
  }

  const message = lines.join("\n")
  return {
    message,
    buildLink: (merchantPhone?: string | null) =>
      buildWhatsAppDeepLink(merchantPhone, message),
  }
}
