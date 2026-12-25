import { normalizeTenantSlug } from "@lib/tenant"

export type ParsedTenantHeader =
  | { kind: "absent" }
  | { kind: "invalid" }
  | { kind: "tenant"; slug: string }

/**
 * Validates the `x-mystore-tenant` request header. A missing header returns
 * `absent`; an empty, malformed, or reserved value returns `invalid`.
 */
export function parseTenantHeaderValue(
  raw: string | null | undefined
): ParsedTenantHeader {
  if (raw === null || raw === undefined) {
    return { kind: "absent" }
  }
  const slug = normalizeTenantSlug(raw)
  return slug ? { kind: "tenant", slug } : { kind: "invalid" }
}

export function resolveRequestHost(request: Request): string | null {
  const raw =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host")
  const host = raw?.split(",")[0]?.trim().toLowerCase()
  return host ? host.replace(/:\d+$/, "") : null
}
