export const LANDING_ROUTE_CONFIG = {
  currentLandingPath: "/lndpage",
}

export function validateAngolaPhone(rawPhone: string): boolean {
  const digits = rawPhone.replace(/\D/g, "")
  if (digits.startsWith("244")) {
    return digits.length === 12 && digits[3] === "9"
  }
  return digits.length === 9 && digits[0] === "9"
}

export function formatKwanza(amountAOA: number): string {
  const safe = Number.isFinite(amountAOA) ? Math.max(0, Math.round(amountAOA)) : 0
  return `${new Intl.NumberFormat("pt-AO", {
    maximumFractionDigits: 0,
  }).format(safe)} Kz`
}

export type OnboardingFormInput = {
  storeName: string
  whatsapp: string
  email: string
}

export function validateOnboardingForm(input: OnboardingFormInput): {
  valid: boolean
  error?: string
} {
  if (input.storeName.trim().length < 2) {
    return {
      valid: false,
      error: "Informe o nome da sua loja ou marca.",
    }
  }
  if (!validateAngolaPhone(input.whatsapp)) {
    return {
      valid: false,
      error:
        "Informe um número de WhatsApp angolano válido (ex: +244 923 456 789).",
    }
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
    return {
      valid: false,
      error: "Informe um email de contacto válido.",
    }
  }
  return { valid: true }
}
