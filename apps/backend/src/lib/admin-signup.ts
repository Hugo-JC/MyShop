export type PasswordRuleCheck = {
  id: "length" | "letter" | "number" | "match"
  label: string
  passed: boolean
}

export type AdminSignupPayload = {
  first_name: string
  last_name: string
  email: string
  password: string
  confirm_password: string
}

export type AdminSignupValidationResult =
  | {
      ok: true
      normalized: {
        first_name: string
        last_name: string
        email: string
        password: string
      }
    }
  | {
      ok: false
      fieldErrors: Partial<Record<keyof AdminSignupPayload, string>>
      message: string
    }

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export function normalizeSignupEmail(raw: string): string {
  return raw.trim().toLowerCase()
}

export function normalizePersonName(raw: string): string {
  return raw.trim().replace(/\s+/g, " ")
}

export function evaluatePasswordRules(
  password: string,
  confirmPassword: string
): PasswordRuleCheck[] {
  return [
    {
      id: "length",
      label: "Pelo menos 8 caracteres",
      passed: password.length >= 8 && password.length <= 128,
    },
    {
      id: "letter",
      label: "Inclui pelo menos uma letra",
      passed: /[A-Za-zÀ-ÿ]/.test(password),
    },
    {
      id: "number",
      label: "Inclui pelo menos um número",
      passed: /\d/.test(password),
    },
    {
      id: "match",
      label: "As palavras-passe coincidem",
      passed: password.length > 0 && password === confirmPassword,
    },
  ]
}

/**
 * Pure validation shared by the admin signup screen and backend registration
 * endpoint so client and server enforce identical rules.
 */
export function validateAdminSignupInput(
  raw: Partial<Record<keyof AdminSignupPayload, unknown>>
): AdminSignupValidationResult {
  const firstName =
    typeof raw.first_name === "string" ? normalizePersonName(raw.first_name) : ""
  const lastName =
    typeof raw.last_name === "string" ? normalizePersonName(raw.last_name) : ""
  const email =
    typeof raw.email === "string" ? normalizeSignupEmail(raw.email) : ""
  const password = typeof raw.password === "string" ? raw.password : ""
  const confirmPassword =
    typeof raw.confirm_password === "string" ? raw.confirm_password : ""

  const fieldErrors: Partial<Record<keyof AdminSignupPayload, string>> = {}

  if (firstName.length < 2 || firstName.length > 50) {
    fieldErrors.first_name = "O nome deve ter entre 2 e 50 caracteres."
  }
  if (lastName.length < 2 || lastName.length > 50) {
    fieldErrors.last_name = "O apelido deve ter entre 2 e 50 caracteres."
  }
  if (!email || email.length > 160 || !EMAIL_PATTERN.test(email)) {
    fieldErrors.email = "Indica um endereço de e-mail válido."
  }
  if (password.length < 8) {
    fieldErrors.password = "A palavra-passe deve ter pelo menos 8 caracteres."
  } else if (password.length > 128) {
    fieldErrors.password = "A palavra-passe não pode exceder 128 caracteres."
  } else if (!/[A-Za-zÀ-ÿ]/.test(password) || !/\d/.test(password)) {
    fieldErrors.password = "A palavra-passe deve incluir letras e números."
  }
  if (confirmPassword !== password) {
    fieldErrors.confirm_password = "As palavras-passe não coincidem."
  }

  const firstError = Object.values(fieldErrors)[0]
  if (firstError) {
    return {
      ok: false,
      fieldErrors,
      message: firstError,
    }
  }

  return {
    ok: true,
    normalized: {
      first_name: firstName,
      last_name: lastName,
      email,
      password,
    },
  }
}
