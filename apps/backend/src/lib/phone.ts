import { MedusaError } from "@medusajs/framework/utils"

export type NormalizedAngolaPhone = {
  local9: string
  e164: string
  compact: string
  masked: string
}

const ANGOLA_LOCAL_PHONE_PATTERN = /^9\d{8}$/
const INTERNATIONAL_DIGITS_PATTERN = /^\d{8,15}$/

/**
 * Normalizes Angola mobile phone numbers into 9-digit local format (`923456789`)
 * and international E.164 format (`+244923456789`).
 */
export function normalizeAngolaPhone(raw: string): NormalizedAngolaPhone {
  const digitsOnly = String(raw ?? "").replace(/\D/g, "")
  let local9 = digitsOnly

  if (digitsOnly.startsWith("00244")) {
    local9 = digitsOnly.slice(5)
  } else if (digitsOnly.startsWith("244") && digitsOnly.length === 12) {
    local9 = digitsOnly.slice(3)
  }

  if (!ANGOLA_LOCAL_PHONE_PATTERN.test(local9)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Número de telemóvel inválido. Informe 9 dígitos angolanos começados por 9 (ex: 923 456 789)."
    )
  }

  return {
    local9,
    e164: `+244${local9}`,
    compact: `244${local9}`,
    masked: `${local9.slice(0, 3)} *** ${local9.slice(6)}`,
  }
}

/**
 * Normalizes either an Angolan mobile number or a valid international E.164
 * phone number into compact digits suitable for WhatsApp APIs and `wa.me` links.
 */
export function normalizeWhatsAppDigits(raw: string): string {
  const trimmed = String(raw ?? "").trim()
  if (!trimmed) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Número de telefone WhatsApp em falta."
    )
  }

  try {
    return normalizeAngolaPhone(trimmed).compact
  } catch {
    const digits = trimmed.replace(/\D/g, "").replace(/^00/, "")
    if (!INTERNATIONAL_DIGITS_PATTERN.test(digits)) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Número de WhatsApp inválido. Use formato angolano (ex: 923456789) ou internacional com indicativo."
      )
    }
    return digits
  }
}

/**
 * Non-throwing helper that returns normalized WhatsApp digits or `null`.
 */
export function tryNormalizeWhatsAppDigits(raw?: string | null): string | null {
  if (!raw || typeof raw !== "string") return null
  try {
    return normalizeWhatsAppDigits(raw)
  } catch {
    return null
  }
}

/**
 * Truncates text without splitting a UTF-16 surrogate pair (e.g., emojis),
 * preventing `encodeURIComponent` from throwing `URIError: URI malformed`.
 */
export function truncateUtf16Safe(input: string, maxUnits: number): string {
  if (maxUnits <= 0 || input.length <= maxUnits) {
    return maxUnits <= 0 ? "" : input
  }
  let end = maxUnits
  const lastCode = input.charCodeAt(end - 1)
  if (lastCode >= 0xd800 && lastCode <= 0xdbff) {
    end -= 1
  }
  return input.slice(0, end)
}

function stripLoneSurrogatesAndControls(input: string): string {
  let out = ""
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i)
    if ((code >= 0x00 && code <= 0x08) || code === 0x0b || code === 0x0c || (code >= 0x0e && code <= 0x1f) || code === 0x7f) {
      continue
    }
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = i + 1 < input.length ? input.charCodeAt(i + 1) : 0
      if (next >= 0xdc00 && next <= 0xdfff) {
        out += input[i] + input[i + 1]
        i += 1
      }
      continue
    }
    if (code >= 0xdc00 && code <= 0xdfff) {
      continue
    }
    out += input[i]
  }
  return out
}

/**
 * Builds a strict `https://wa.me/<digits>?text=...` URL.
 * Rejects invalid phone numbers and prevents arbitrary URL schemes or malformed UTF-16 crashes.
 */
export function buildWhatsAppDeepLink(
  rawPhone?: string | null,
  message?: string | null
): string | null {
  const digits = tryNormalizeWhatsAppDigits(rawPhone)
  if (!digits) {
    return null
  }
  const base = `https://wa.me/${digits}`
  const cleaned =
    typeof message === "string"
      ? stripLoneSurrogatesAndControls(message).trim()
      : ""
  if (!cleaned) {
    return base
  }
  const encoded = encodeURIComponent(truncateUtf16Safe(cleaned, 3500))
  return `${base}?text=${encoded}`
}
