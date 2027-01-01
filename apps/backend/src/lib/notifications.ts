import { normalizeAngolaPhone } from "./phone"
import { MedusaError } from "@medusajs/framework/utils"

export type NotificationTemplateId =
  | "order-confirmation"
  | "order-receipt"
  | "merchant-new-order"
  | "order-completed"
  | "payment-reference"
  | "shipment-created"
  | "cart-recovery"
  | "manual-test"

export type OrderReceiptItem = {
  title: string
  quantity: number
  unitPrice?: number
  total?: number
}

export type OrderNotificationData = {
  orderId?: string
  displayId?: string | number
  storeName?: string
  customerName?: string
  totalAmount?: number
  subtotalAmount?: number
  shippingAmount?: number
  discountAmount?: number
  currencyCode?: string
  paymentMethod?: string
  paymentStatus?: string
  referenceEntity?: string
  referenceNumber?: string
  trackingUrl?: string
  checkoutUrl?: string
  receiptUrl?: string
  receiptReference?: string
  shippingAddressText?: string
  issuedAt?: string
  items?: OrderReceiptItem[]
}

export function escapeNotificationHtml(raw: unknown): string {
  const str = String(raw ?? "")
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

export function formatWhatsAppRecipient(rawPhone: string): string {
  const trimmed = rawPhone.trim()
  if (!trimmed) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Numero de telefone WhatsApp em falta."
    )
  }

  try {
    return normalizeAngolaPhone(trimmed).compact
  } catch {
    const digits = trimmed.replace(/\D/g, "")
    if (digits.length < 8 || digits.length > 15) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Numero de telefone WhatsApp invalido. Use formato angolano (ex: 923456789) ou internacional E.164."
      )
    }
    return digits
  }
}

export function formatNotificationCurrency(
  amount?: number,
  currencyCode = "aoa"
): string {
  if (typeof amount !== "number" || !Number.isFinite(amount)) {
    return ""
  }
  const code = currencyCode.trim().toUpperCase() || "AOA"
  if (code === "AOA") {
    return `${Math.round(amount).toLocaleString("pt-PT")} Kz`
  }
  try {
    return new Intl.NumberFormat("pt-PT", {
      style: "currency",
      currency: code,
    }).format(amount)
  } catch {
    return `${amount} ${code}`
  }
}

const PAYMENT_STATUS_LABELS: Record<string, string> = {
  captured: "Pago",
  authorized: "Autorizado",
  partially_captured: "Parcialmente pago",
  awaiting: "Aguardando pagamento",
  not_paid: "Por pagar",
  requires_action: "Requer ação",
  canceled: "Cancelado",
  refunded: "Reembolsado",
  partially_refunded: "Parcialmente reembolsado",
}

export function formatPaymentStatusLabel(rawStatus?: string | null): string {
  const key = rawStatus?.trim().toLowerCase()
  if (!key) return "Pendente"
  return PAYMENT_STATUS_LABELS[key] || rawStatus!.trim()
}

function formatReceiptDate(rawDate?: string | null): string {
  if (!rawDate) return ""
  const parsed = new Date(rawDate)
  if (Number.isNaN(parsed.getTime())) return ""
  try {
    return new Intl.DateTimeFormat("pt-PT", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(parsed)
  } catch {
    return parsed.toISOString().slice(0, 16).replace("T", " ")
  }
}

export type OrderReceiptSource = {
  id: string
  display_id?: number | string | null
  total?: number | null
  subtotal?: number | null
  shipping_total?: number | null
  discount_total?: number | null
  currency_code?: string | null
  payment_status?: string | null
  created_at?: string | Date | null
  shipping_address?: {
    first_name?: string | null
    last_name?: string | null
    address_1?: string | null
    address_2?: string | null
    city?: string | null
    province?: string | null
    country_code?: string | null
  } | null
  items?: Array<{
    title?: string | null
    quantity?: number | null
    unit_price?: number | null
    total?: number | null
  }> | null
  payment_collections?: Array<{
    payment_sessions?: Array<{
      provider_id?: string | null
      data?: Record<string, unknown> | null
    }> | null
  }> | null
}

/**
 * Builds structured order notification & receipt data from a Medusa order graph row.
 */
export function buildOrderReceiptNotificationData(
  order: OrderReceiptSource,
  storeName: string,
  options?: { receiptUrl?: string }
): OrderNotificationData {
  const session = order.payment_collections?.[0]?.payment_sessions?.[0]
  const reference = session?.data?.reference as
    | { entity?: string; referenceNumber?: string }
    | undefined

  const customerName = [
    order.shipping_address?.first_name,
    order.shipping_address?.last_name,
  ]
    .filter(Boolean)
    .join(" ")
    .trim()

  const addressParts = [
    order.shipping_address?.address_1,
    order.shipping_address?.address_2,
    order.shipping_address?.city,
    order.shipping_address?.province,
    order.shipping_address?.country_code?.toUpperCase(),
  ]
    .map((part) => (typeof part === "string" ? part.trim() : ""))
    .filter(Boolean)

  const items: OrderReceiptItem[] = (order.items ?? [])
    .filter((item) => Boolean(item && (item.title || item.quantity)))
    .slice(0, 20)
    .map((item) => {
      const quantity =
        typeof item.quantity === "number" && Number.isFinite(item.quantity)
          ? Math.max(1, Math.trunc(item.quantity))
          : 1
      const unitPrice =
        typeof item.unit_price === "number" && Number.isFinite(item.unit_price)
          ? item.unit_price
          : undefined
      const total =
        typeof item.total === "number" && Number.isFinite(item.total)
          ? item.total
          : unitPrice !== undefined
            ? unitPrice * quantity
            : undefined

      return {
        title: (item.title || "Artigo").trim(),
        quantity,
        unitPrice,
        total,
      }
    })

  const issuedAt =
    order.created_at instanceof Date
      ? order.created_at.toISOString()
      : typeof order.created_at === "string"
        ? order.created_at
        : undefined

  const displayRef = order.display_id ? String(order.display_id) : order.id
  const safeReceiptUrl =
    options?.receiptUrl && /^https?:\/\//i.test(options.receiptUrl.trim())
      ? options.receiptUrl.trim()
      : undefined

  return {
    orderId: order.id,
    displayId: order.display_id ?? undefined,
    storeName: storeName.trim() || "MyShop",
    customerName: customerName || "Cliente",
    totalAmount: Number(order.total ?? 0),
    subtotalAmount:
      typeof order.subtotal === "number" ? order.subtotal : undefined,
    shippingAmount:
      typeof order.shipping_total === "number"
        ? order.shipping_total
        : undefined,
    discountAmount:
      typeof order.discount_total === "number"
        ? order.discount_total
        : undefined,
    currencyCode: order.currency_code || "aoa",
    paymentMethod: session?.provider_id ?? undefined,
    paymentStatus: order.payment_status ?? undefined,
    referenceEntity: reference?.entity,
    referenceNumber: reference?.referenceNumber,
    receiptReference: `CMP-${displayRef}`,
    receiptUrl: safeReceiptUrl,
    shippingAddressText: addressParts.length > 0 ? addressParts.join(", ") : undefined,
    issuedAt,
    items,
  }
}

export function renderWhatsAppOrderText(
  template: string,
  data: OrderNotificationData
): string {
  const storeName = data.storeName?.trim() || "MyShop"
  const customer = data.customerName?.trim() || "cliente"
  const orderRef = data.displayId ? `#${data.displayId}` : data.orderId || ""
  const currency = data.currencyCode || "aoa"
  const totalFormatted = formatNotificationCurrency(data.totalAmount, currency)

  switch (template) {
    case "order-receipt": {
      const lines: Array<string | null> = [
        `*COMPROVATIVO DE ENCOMENDA — ${storeName.toUpperCase()}*`,
        data.receiptReference ? `Ref. Comprovativo: ${data.receiptReference}` : null,
        orderRef ? `Encomenda: ${orderRef}` : null,
        formatReceiptDate(data.issuedAt)
          ? `Data: ${formatReceiptDate(data.issuedAt)}`
          : null,
        `Cliente: ${customer}`,
        data.shippingAddressText ? `Entrega: ${data.shippingAddressText}` : null,
        "",
      ]

      if (data.items && data.items.length > 0) {
        lines.push("*Artigos:*")
        for (const item of data.items.slice(0, 20)) {
          const itemAmount = formatNotificationCurrency(
            item.total ??
              (item.unitPrice !== undefined
                ? item.unitPrice * item.quantity
                : undefined),
            currency
          )
          lines.push(
            `• ${item.quantity}x ${item.title}${itemAmount ? ` — ${itemAmount}` : ""}`
          )
        }
        lines.push("")
      }

      if (typeof data.subtotalAmount === "number" && data.subtotalAmount > 0) {
        lines.push(
          `Subtotal: ${formatNotificationCurrency(data.subtotalAmount, currency)}`
        )
      }
      if (typeof data.shippingAmount === "number" && data.shippingAmount > 0) {
        lines.push(
          `Entrega: ${formatNotificationCurrency(data.shippingAmount, currency)}`
        )
      }
      if (typeof data.discountAmount === "number" && data.discountAmount > 0) {
        lines.push(
          `Desconto: -${formatNotificationCurrency(data.discountAmount, currency)}`
        )
      }
      if (totalFormatted) {
        lines.push(`*Total: ${totalFormatted}*`)
      }

      lines.push(`Estado do pagamento: ${formatPaymentStatusLabel(data.paymentStatus)}`)

      if (data.referenceEntity && data.referenceNumber) {
        lines.push(
          `Multicaixa — Entidade: ${data.referenceEntity} | Ref: ${data.referenceNumber}`
        )
      }

      if (data.receiptUrl && /^https?:\/\//i.test(data.receiptUrl)) {
        lines.push(`Comprovativo digital: ${data.receiptUrl}`)
      }

      lines.push("")
      lines.push(`Obrigado por comprar na ${storeName}!`)

      return lines
        .filter((line): line is string => line !== null)
        .join("\n")
    }

    case "payment-reference":
      return [
        `Ola ${customer},`,
        `A referencia Multicaixa da sua encomenda ${orderRef} na ${storeName} esta pronta:`,
        data.referenceEntity ? `Entidade: ${data.referenceEntity}` : null,
        data.referenceNumber ? `Referencia: ${data.referenceNumber}` : null,
        totalFormatted ? `Valor: ${totalFormatted}` : null,
        `Pague no Multicaixa Express ou ATM para confirmar o envio.`,
      ]
        .filter(Boolean)
        .join("\n")

    case "shipment-created":
      return [
        `Ola ${customer},`,
        `A sua encomenda ${orderRef} da ${storeName} foi expedida!`,
        data.trackingUrl ? `Acompanhar entrega: ${data.trackingUrl}` : null,
      ]
        .filter(Boolean)
        .join("\n")

    case "cart-recovery":
      return [
        `Ola ${customer},`,
        `Os seus artigos continuam reservados na ${storeName}.`,
        data.checkoutUrl ? `Concluir compra: ${data.checkoutUrl}` : null,
      ]
        .filter(Boolean)
        .join("\n")

    case "merchant-new-order":
      return [
        `*NOVO PEDIDO ${orderRef} — ${storeName.toUpperCase()}*`,
        `Cliente: ${customer}`,
        data.shippingAddressText ? `Entrega: ${data.shippingAddressText}` : null,
        totalFormatted ? `Total: ${totalFormatted}` : null,
        `Aceda ao painel Admin para confirmar o pedido, acompanhar a entrega e concluir (Entregue e Pago).`,
      ]
        .filter(Boolean)
        .join("\n")

    case "order-completed":
      return [
        `Ola ${customer},`,
        `A sua encomenda ${orderRef} na ${storeName} foi concluida (Entregue e Paga)${totalFormatted ? ` — ${totalFormatted}` : ""}.`,
        `Obrigado por comprar na ${storeName}!`,
      ]
        .filter(Boolean)
        .join("\n")

    case "manual-test":
      return `Mensagem de teste MyShop (${storeName}): canal WhatsApp Business configurado com sucesso.`

    case "order-confirmation":
    default:
      return [
        `Ola ${customer},`,
        `Recebemos a sua encomenda ${orderRef} na ${storeName}${totalFormatted ? ` no valor de ${totalFormatted}` : ""}.`,
        data.referenceNumber && data.referenceEntity
          ? `Referencia Multicaixa: Entidade ${data.referenceEntity} · Ref ${data.referenceNumber}`
          : null,
        `Obrigado por comprar na ${storeName}!`,
      ]
        .filter(Boolean)
        .join("\n")
  }
}

export function renderOrderEmailTemplate(
  template: string,
  data: OrderNotificationData
): { subject: string; html: string; text: string } {
  const storeName = escapeNotificationHtml(data.storeName?.trim() || "MyShop")
  const customer = escapeNotificationHtml(data.customerName?.trim() || "Cliente")
  const orderRef = escapeNotificationHtml(
    data.displayId ? `#${data.displayId}` : data.orderId || ""
  )
  const totalFormatted = escapeNotificationHtml(
    formatNotificationCurrency(data.totalAmount, data.currencyCode)
  )
  const referenceEntity = data.referenceEntity
    ? escapeNotificationHtml(data.referenceEntity)
    : ""
  const referenceNumber = data.referenceNumber
    ? escapeNotificationHtml(data.referenceNumber)
    : ""
  const checkoutUrl =
    typeof data.checkoutUrl === "string" &&
    /^https?:\/\//i.test(data.checkoutUrl)
      ? escapeNotificationHtml(data.checkoutUrl)
      : ""

  let subject = `Confirmacao da encomenda ${orderRef} — ${data.storeName || "MyShop"}`
  let headline = `Encomenda ${orderRef} confirmada`
  let bodyParagraph = `Ola ${customer}, recebemos o seu pedido na loja ${storeName}.`

  if (template === "payment-reference") {
    subject = `Referencia Multicaixa ${orderRef} — ${data.storeName || "MyShop"}`
    headline = `Dados para Pagamento por Referencia`
    bodyParagraph = `Ola ${customer}, utilize a entidade e referencia abaixo no Multicaixa Express ou ATM para concluir a encomenda ${orderRef}.`
  } else if (template === "shipment-created") {
    subject = `Encomenda ${orderRef} expedida — ${data.storeName || "MyShop"}`
    headline = `A sua encomenda esta a caminho`
    bodyParagraph = `Ola ${customer}, a loja ${storeName} expediu a encomenda ${orderRef}.`
  } else if (template === "merchant-new-order") {
    subject = `Novo pedido ${orderRef} — ${data.storeName || "MyShop"}`
    headline = `Novo pedido registado`
    bodyParagraph = `O cliente ${customer} registou o pedido ${orderRef} na loja ${storeName}. Abra o painel Admin para acompanhar a entrega e concluir o pagamento.`
  } else if (template === "order-completed") {
    subject = `Pedido ${orderRef} concluído — ${data.storeName || "MyShop"}`
    headline = `Encomenda entregue e paga`
    bodyParagraph = `Olá ${customer}, o seu pedido ${orderRef} na loja ${storeName} foi concluído com sucesso.`
  } else if (template === "manual-test") {
    subject = `Teste de integracao Resend — ${data.storeName || "MyShop"}`
    headline = `Canal de Email Resend operacional`
    bodyParagraph = `Esta mensagem confirma que os envios transacionais de ${storeName} estao ligados.`
  }

  const referenceBlock =
    referenceEntity && referenceNumber
      ? `<div style="margin:20px 0;padding:16px 20px;background:#F6F6F4;border-radius:12px;">
          <p style="margin:0 0 6px;font-size:12px;color:#6B7280;">Referência de Pagamento</p>
          <p style="margin:0;font-size:15px;color:#1A1C20;font-variant-numeric:tabular-nums;"><strong>Entidade:</strong> ${referenceEntity} &nbsp;|&nbsp; <strong>Referencia:</strong> ${referenceNumber}</p>
        </div>`
      : ""

  const totalBlock = totalFormatted
    ? `<p style="margin:12px 0;font-size:15px;color:#1A1C20;font-variant-numeric:tabular-nums;"><strong>Total:</strong> ${totalFormatted}</p>`
    : ""

  const ctaBlock = checkoutUrl
    ? `<p style="margin:24px 0 0;"><a href="${checkoutUrl}" style="display:inline-block;padding:12px 20px;background:#1F2937;color:#FFFFFF;text-decoration:none;border-radius:12px;font-size:14px;font-weight:500;">Acompanhar na loja</a></p>`
    : ""

  const html = `<!doctype html>
<html lang="pt">
  <body style="margin:0;padding:32px 16px;background:#FAF9F7;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#1A1C20;">
    <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border-radius:20px;padding:32px;">
      <p style="margin:0 0 8px;font-size:12px;font-weight:500;color:#6B7280;">${storeName}</p>
      <h1 style="margin:0 0 14px;font-size:22px;font-weight:600;line-height:1.25;color:#1A1C20;">${headline}</h1>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#5A606D;">${bodyParagraph}</p>
      ${totalBlock}
      ${referenceBlock}
      ${ctaBlock}
    </div>
  </body>
</html>`

  const text = renderWhatsAppOrderText(template, data)
  return { subject, html, text }
}

export async function sendWhatsAppCloudMessage(input: {
  to: string
  template: string
  data: OrderNotificationData
  accessToken?: string
  phoneNumberId?: string
  apiVersion?: string
  metaTemplateName?: string
  languageCode?: string
}): Promise<{ id: string; mode: "live" | "logged" }> {
  const recipient = formatWhatsAppRecipient(input.to)
  const textBody = renderWhatsAppOrderText(input.template, input.data)

  if (!input.accessToken || !input.phoneNumberId) {
    return {
      id: `wa_log_${Date.now()}`,
      mode: "logged",
    }
  }

  const version = input.apiVersion || "20.0"
  const endpoint = `https://graph.facebook.com/v${version}/${encodeURIComponent(input.phoneNumberId)}/messages`

  const useStructuredTemplate =
    Boolean(input.metaTemplateName) &&
    input.template === "order-confirmation" &&
    Boolean(input.data.displayId || input.data.orderId)

  const body = useStructuredTemplate
    ? {
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: recipient,
        type: "template",
        template: {
          name: input.metaTemplateName,
          language: { code: input.languageCode || "pt_PT" },
          components: [
            {
              type: "body",
              parameters: [
                {
                  type: "text",
                  text: input.data.customerName || "Cliente",
                },
                {
                  type: "text",
                  text: String(
                    input.data.displayId || input.data.orderId || ""
                  ),
                },
              ],
            },
          ],
        },
      }
    : {
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: recipient,
        type: "text",
        text: {
          preview_url: false,
          body: textBody,
        },
      }

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${input.accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  })

  if (!response.ok) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      `WhatsApp Cloud API falhou (HTTP ${response.status}).`
    )
  }

  const json = (await response.json()) as {
    messages?: { id?: string }[]
  }

  return {
    id: json.messages?.[0]?.id || `wa_${Date.now()}`,
    mode: "live",
  }
}

export async function sendResendEmail(input: {
  to: string
  template: string
  data: OrderNotificationData
  apiKey?: string
  fromEmail?: string
  fromName?: string
}): Promise<{ id: string; mode: "live" | "logged" }> {
  const toEmail = input.to.trim()
  if (
    !toEmail ||
    !toEmail.includes("@") ||
    /[\r\n]/.test(toEmail) ||
    (input.fromEmail && /[\r\n]/.test(input.fromEmail)) ||
    (input.fromName && /[\r\n]/.test(input.fromName))
  ) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Endereco de email de destino invalido."
    )
  }

  const rendered = renderOrderEmailTemplate(input.template, input.data)

  if (!input.apiKey || !input.fromEmail) {
    return {
      id: `email_log_${Date.now()}`,
      mode: "logged",
    }
  }

  const fromHeader = input.fromName
    ? `${input.fromName.trim()} <${input.fromEmail.trim()}>`
    : input.fromEmail.trim()

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${input.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: fromHeader,
      to: [toEmail],
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
    }),
    signal: AbortSignal.timeout(15_000),
  })

  if (!response.ok) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      `Resend API falhou (HTTP ${response.status}).`
    )
  }

  const json = (await response.json()) as { id?: string }
  return {
    id: json.id || `resend_${Date.now()}`,
    mode: "live",
  }
}
