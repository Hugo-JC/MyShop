import { resolveTenantTheme } from "@lib/data/themes"
import { classifyStoreResolutionError } from "@lib/store-errors"
import {
  parseTenantHeaderValue,
  resolveRequestHost,
} from "@lib/tenant-header"
import type { ResolvedTenantTheme } from "@lib/theme-engine/contracts"

export type TenantRequestErrorCode =
  | "invalid_tenant"
  | "tenant_required"
  | "tenant_not_found"
  | "tenant_suspended"
  | "tenant_unavailable"

export type RequestTenantResult =
  | { ok: true; theme: ResolvedTenantTheme }
  | {
      ok: false
      status: number
      code: TenantRequestErrorCode
      message: string
    }

async function loadTheme(
  input: { tenant?: string; host?: string },
  explicitTenant: boolean
): Promise<RequestTenantResult> {
  try {
    const theme = await resolveTenantTheme(input)
    return { ok: true, theme }
  } catch (error) {
    const kind = classifyStoreResolutionError(error)
    if (kind === "suspended") {
      return {
        ok: false,
        status: 403,
        code: "tenant_suspended",
        message: "This store is unavailable.",
      }
    }
    if (kind === "not_found") {
      return explicitTenant
        ? {
            ok: false,
            status: 404,
            code: "tenant_not_found",
            message: "Store not found.",
          }
        : {
            ok: false,
            status: 400,
            code: "tenant_required",
            message:
              "An explicit x-mystore-tenant header or a verified store domain is required.",
          }
    }
    return {
      ok: false,
      status: kind === "rate_limited" ? 429 : 503,
      code: "tenant_unavailable",
      message: "Store is temporarily unavailable.",
    }
  }
}

/**
 * Resolves the store for API entrypoints that bypass the proxy (UCP, /buy).
 * Header values are validated strictly; without a header, only a verified
 * custom domain resolves, and there is no implicit default tenant.
 */
export async function resolveRequestTenant(
  request: Request
): Promise<RequestTenantResult> {
  const parsed = parseTenantHeaderValue(
    request.headers.get("x-mystore-tenant")
  )

  if (parsed.kind === "invalid") {
    return {
      ok: false,
      status: 400,
      code: "invalid_tenant",
      message: "x-mystore-tenant must be a valid, non-reserved store slug.",
    }
  }

  if (parsed.kind === "tenant") {
    return loadTheme({ tenant: parsed.slug }, true)
  }

  const host = resolveRequestHost(request)
  if (!host) {
    return {
      ok: false,
      status: 400,
      code: "tenant_required",
      message:
        "An explicit x-mystore-tenant header or a verified store domain is required.",
    }
  }
  return loadTheme({ host }, false)
}
