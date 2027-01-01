export type WhatsAppOrderItem = {
  title: string
  variantTitle?: string | null
  quantity: number
  unitPrice?: number | null
  total?: number | null
}

export type WhatsAppCustomerForm = {
  customerName: string
  customerPhone: string
  customerEmail?: string
  addressLine: string
  city: string
  province?: string
  deliveryNotes?: string
}

export type WhatsAppValidationResult = {
  valid: boolean
  errors: Partial<Record<keyof WhatsAppCustomerForm, string>>
  normalizedPhone: string | null
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function normalizeWhatsAppPhone(raw?: string | null): string | null {
  const digits = String(raw ?? "").replace(/\D/g, "")
  if (!digits) return null
  // Angola local 9-digit mobile numbers (9xx xxx xxx)
  if (digits.length === 9 && digits.startsWith("9")) {
    return `244${digits}`
  }
  // Remove leading international prefix 00
  const stripped = digits.startsWith("00") ? digits.slice(2) : digits
  if (stripped.length < 9 || stripped.length > 15) {
    return null
  }
  return stripped
}

export function validateWhatsAppCustomerForm(
  form: WhatsAppCustomerForm
): WhatsAppValidationResult {
  const errors: Partial<Record<keyof WhatsAppCustomerForm, string>> = {}

  if (form.customerName.trim().length < 2) {
    errors.customerName = "Informe o seu nome completo."
  }

  const normalizedPhone = normalizeWhatsAppPhone(form.customerPhone)
  if (!normalizedPhone) {
    errors.customerPhone =
      "Informe um número de telefone/WhatsApp válido (ex: 923 456 789)."
  }

  const trimmedEmail = form.customerEmail?.trim() ?? ""
  if (trimmedEmail && !EMAIL_PATTERN.test(trimmedEmail)) {
    errors.customerEmail = "Indique um endereço de e-mail válido."
  }

  if (form.addressLine.trim().length < 3) {
    errors.addressLine = "Indique a morada, bairro ou ponto de referência."
  }

  if (form.city.trim().length < 2) {
    errors.city = "Indique a cidade ou município."
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    normalizedPhone,
  }
}

export function formatWhatsAppAmount(
  amount?: number | null,
  currencyCode = "aoa"
): string {
  const numeric = typeof amount === "number" && Number.isFinite(amount) ? amount : 0
  const code = (currencyCode || "aoa").trim().toUpperCase()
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

export function buildWhatsAppOrderMessage(input: {
  storeName: string
  orderRef?: string | null
  customer: WhatsAppCustomerForm
  currencyCode?: string | null
  total?: number | null
  items: WhatsAppOrderItem[]
}): string {
  const currency = (input.currencyCode || "aoa").toLowerCase()
  const lines: string[] = [
    `Olá ${input.storeName}! Quero confirmar o meu pedido${input.orderRef ? ` (${input.orderRef})` : ""}:`,
    "",
    "*Produtos:*",
  ]

  for (const item of input.items.slice(0, 30)) {
    const qty = Math.max(1, Math.trunc(item.quantity))
    const variantSuffix =
      item.variantTitle && item.variantTitle !== "Default Variant"
        ? ` (${item.variantTitle})`
        : ""
    const lineValue =
      typeof item.total === "number"
        ? formatWhatsAppAmount(item.total, currency)
        : typeof item.unitPrice === "number"
          ? formatWhatsAppAmount(item.unitPrice * qty, currency)
          : ""
    lines.push(
      `• ${qty}x ${item.title}${variantSuffix}${lineValue ? ` — ${lineValue}` : ""}`
    )
  }

  if (typeof input.total === "number" && Number.isFinite(input.total)) {
    lines.push("")
    lines.push(`*Total estimado: ${formatWhatsAppAmount(input.total, currency)}*`)
  }

  lines.push("")
  lines.push("*Dados para entrega e contacto:*")
  lines.push(`Nome: ${input.customer.customerName.trim()}`)
  lines.push(`Telefone/WhatsApp: ${input.customer.customerPhone.trim()}`)
  if (input.customer.customerEmail?.trim()) {
    lines.push(`E-mail: ${input.customer.customerEmail.trim()}`)
  }
  lines.push(`Morada: ${input.customer.addressLine.trim()}`)
  const location = [
    input.customer.city.trim(),
    input.customer.province?.trim(),
  ]
    .filter(Boolean)
    .join(", ")
  lines.push(`Cidade/Município: ${location}`)
  if (input.customer.deliveryNotes?.trim()) {
    lines.push(`Notas: ${input.customer.deliveryNotes.trim()}`)
  }

  return lines.join("\n")
}

export function buildWhatsAppCheckoutUrl(
  merchantPhone?: string | null,
  message?: string | null
): string | null {
  const digits = normalizeWhatsAppPhone(merchantPhone)
  if (!digits) {
    return null
  }
  const encodedText = encodeURIComponent(message ?? "")
  return `https://wa.me/${digits}${encodedText ? `?text=${encodedText}` : ""}`
}
