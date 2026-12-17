export const APPYPAY_GPO_PREFIXES = [
  "pp_appypay-gpo_",
  "pp_appypay_appypay-gpo",
] as const

export const APPYPAY_REF_PREFIXES = [
  "pp_appypay-ref_",
  "pp_appypay_appypay-ref",
] as const

export function isAppyPayGpoProvider(providerId?: string | null): boolean {
  if (!providerId) return false
  return APPYPAY_GPO_PREFIXES.some(
    (prefix) => providerId === prefix || providerId.startsWith(prefix)
  )
}

export function isAppyPayRefProvider(providerId?: string | null): boolean {
  if (!providerId) return false
  return APPYPAY_REF_PREFIXES.some(
    (prefix) => providerId === prefix || providerId.startsWith(prefix)
  )
}

export function isAppyPayProvider(providerId?: string | null): boolean {
  return isAppyPayGpoProvider(providerId) || isAppyPayRefProvider(providerId)
}

export type AngolaMsisdnCheck = {
  valid: boolean
  local9: string
  formatted: string
  error?: string
}

export function normalizeAngolaMsisdn(raw: string): AngolaMsisdnCheck {
  const digits = raw.replace(/\D/g, "")
  let local9 = digits

  if (digits.startsWith("00244")) {
    local9 = digits.slice(5)
  } else if (digits.startsWith("244") && digits.length === 12) {
    local9 = digits.slice(3)
  }

  if (!/^9\d{8}$/.test(local9)) {
    return {
      valid: false,
      local9,
      formatted: raw.trim(),
      error:
        "Informe 9 dígitos angolanos começados por 9 (ex: 923 456 789).",
    }
  }

  return {
    valid: true,
    local9,
    formatted: `${local9.slice(0, 3)} ${local9.slice(3, 6)} ${local9.slice(6)}`,
  }
}
