import { normalizeAngolaPhone } from "./appypay"
import { MedusaError } from "@medusajs/framework/utils"

export type NotificationTemplateId =
  | "order-confirmation"
  | "payment-reference"
  | "shipment-created"
  | "cart-recovery"
  | "manual-test"

export type OrderNotificationData = {
  orderId?: string
  displayId?: string | number
  storeName?: string
  customerName?: string
  totalAmount?: number
  currencyCode?: string
  paymentMethod?: string
  referenceEntity?: string
  referenceNumber?: string
  trackingUrl?: string
  checkoutUrl?: string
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

export function renderWhatsAppOrderText(
  template: string,
  data: OrderNotificationData
): string {
  const storeName = data.storeName?.trim() || "MyShop"
  const customer = data.customerName?.trim() || "cliente"
  const orderRef = data.displayId ? `#${data.displayId}` : data.orderId || ""
  const totalFormatted = formatNotificationCurrency(
    data.totalAmount,
    data.currencyCode
  )

  switch (template) {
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
  } else if (template === "manual-test") {
    subject = `Teste de integracao Resend — ${data.storeName || "MyShop"}`
    headline = `Canal de Email Resend operacional`
    bodyParagraph = `Esta mensagem confirma que os envios transacionais de ${storeName} estao ligados.`
  }

  const referenceBlock =
    referenceEntity && referenceNumber
      ? `<div style="margin:20px 0;padding:16px 20px;background:#F6F6F4;border-radius:12px;">
          <p style="margin:0 0 6px;font-size:12px;color:#6B7280;">Pagamento por Referencia (AppyPay)</p>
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
    const errText = await response.text().catch(() => "")
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      `WhatsApp Cloud API falhou (HTTP ${response.status}): ${errText.slice(0, 180)}`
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
  if (!toEmail || !toEmail.includes("@")) {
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
    ? `${input.fromName} <${input.fromEmail}>`
    : input.fromEmail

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
    const errText = await response.text().catch(() => "")
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      `Resend API falhou (HTTP ${response.status}): ${errText.slice(0, 180)}`
    )
  }

  const json = (await response.json()) as { id?: string }
  return {
    id: json.id || `resend_${Date.now()}`,
    mode: "live",
  }
}
