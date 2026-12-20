import { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { getBackendEnv } from "./env"

function splitList(raw: string | undefined): string[] {
  return (raw ?? "")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean)
}

export function getAdminGoogleAllowlist(): { emails: string[]; domains: string[] } {
  const env = getBackendEnv()
  return {
    emails: splitList(env.ADMIN_GOOGLE_ALLOWED_EMAILS),
    domains: splitList(env.ADMIN_GOOGLE_ALLOWED_DOMAINS),
  }
}

export function isAllowedAdminGoogleEmail(email: string | undefined): boolean {
  const normalized = email?.trim().toLowerCase()
  if (!normalized) {
    return false
  }

  const atIndex = normalized.indexOf("@")
  if (atIndex <= 0 || atIndex === normalized.length - 1) {
    return false
  }

  const { emails, domains } = getAdminGoogleAllowlist()
  if (emails.includes(normalized)) {
    return true
  }

  const domain = normalized.slice(atIndex + 1)
  return domains.includes(domain)
}

/**
 * Medusa provisions (or links) an admin user from any verified Google identity
 * that completes the callback. Gate that step on the configured allowlist so
 * a random Google account can never create itself an admin user.
 */
export function enforceAdminGoogleAllowlist(
  req: MedusaRequest,
  _res: MedusaResponse,
  next: MedusaNextFunction
) {
  const authContext = (
    req as MedusaRequest & {
      auth_context?: { user_metadata?: { email?: unknown } }
    }
  ).auth_context
  const email =
    typeof authContext?.user_metadata?.email === "string"
      ? authContext.user_metadata.email
      : undefined

  if (!isAllowedAdminGoogleEmail(email)) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Esta conta Google não tem acesso ao painel da MyShop."
    )
  }

  next()
}
