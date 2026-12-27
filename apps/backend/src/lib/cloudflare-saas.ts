import { MedusaError } from "@medusajs/framework/utils"
import { getBackendEnv } from "./env"
import { captureBackendException } from "./observability"

const CLOUDFLARE_API_BASE = "https://api.cloudflare.com/client/v4"
const CLOUDFLARE_TIMEOUT_MS = 5000

const IPV4_PATTERN = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/
const HOSTNAME_PATTERN =
  /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/

export type TenantKvRecord = {
  storeId: string
  slug: string
  salesChannelId: string | null
  defaultCountryCode: string
  status: "active" | "suspended"
  updatedAt: string
}

export function normalizeCustomHostname(rawHostname?: string | null): string | null {
  if (!rawHostname) {
    return null
  }

  const trimmed = rawHostname.trim().toLowerCase().replace(/\.+$/, "")
  if (!trimmed) {
    return null
  }

  if (
    trimmed.includes("://") ||
    trimmed.includes("/") ||
    trimmed.includes("?") ||
    trimmed.includes("#") ||
    trimmed.includes(":") ||
    trimmed.includes("*") ||
    trimmed.includes("@") ||
    trimmed.includes(" ")
  ) {
    return null
  }

  if (
    trimmed === "localhost" ||
    trimmed.endsWith(".localhost") ||
    trimmed.endsWith(".local") ||
    trimmed.endsWith(".internal")
  ) {
    return null
  }

  if (IPV4_PATTERN.test(trimmed)) {
    return null
  }

  if (!HOSTNAME_PATTERN.test(trimmed)) {
    return null
  }

  return trimmed
}

export function buildTenantKvRecord(input: {
  storeId: string
  slug: string
  salesChannelId?: string | null
  defaultCountryCode?: string | null
  status?: "active" | "suspended"
}): TenantKvRecord {
  const storeId = input.storeId?.trim()
  const slug = input.slug?.trim().toLowerCase()
  if (!storeId || !slug) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "storeId and slug are required to build a tenant KV record"
    )
  }

  return {
    storeId,
    slug,
    salesChannelId: input.salesChannelId?.trim() || null,
    defaultCountryCode: (input.defaultCountryCode?.trim().toLowerCase() || "ao"),
    status: input.status === "suspended" ? "suspended" : "active",
    updatedAt: new Date().toISOString(),
  }
}

export function isCloudflareSaasConfiguredFromEnv(): boolean {
  const env = getBackendEnv()
  return Boolean(
    env.CLOUDFLARE_API_TOKEN?.trim() &&
      env.CLOUDFLARE_ZONE_ID?.trim() &&
      env.CLOUDFLARE_SAAS_FALLBACK_ORIGIN?.trim()
  )
}

export function isCloudflareKvConfiguredFromEnv(): boolean {
  const env = getBackendEnv()
  return Boolean(
    env.CLOUDFLARE_API_TOKEN?.trim() &&
      env.CLOUDFLARE_ACCOUNT_ID?.trim() &&
      env.CLOUDFLARE_TENANT_KV_NAMESPACE_ID?.trim()
  )
}

export type CloudflareOperationResult = {
  ok: boolean
  skipped?: boolean
  id?: string
  status?: string
  reason?: string
}

export async function registerCustomHostname(
  rawHostname: string
): Promise<CloudflareOperationResult> {
  const hostname = normalizeCustomHostname(rawHostname)
  if (!hostname) {
    return { ok: false, reason: "invalid_hostname" }
  }

  const env = getBackendEnv()
  const token = env.CLOUDFLARE_API_TOKEN?.trim()
  const zoneId = env.CLOUDFLARE_ZONE_ID?.trim()
  const fallbackOrigin = normalizeCustomHostname(env.CLOUDFLARE_SAAS_FALLBACK_ORIGIN)

  if (!token || !zoneId || !fallbackOrigin) {
    return { ok: false, skipped: true, reason: "cloudflare_saas_not_configured" }
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), CLOUDFLARE_TIMEOUT_MS)

  try {
    const response = await fetch(
      `${CLOUDFLARE_API_BASE}/zones/${encodeURIComponent(zoneId)}/custom_hostnames`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          hostname,
          ssl: {
            method: "http",
            type: "dv",
            settings: {
              min_tls_version: "1.2",
            },
          },
          custom_origin_server: fallbackOrigin,
        }),
        signal: controller.signal,
      }
    )

    const body = (await response.json().catch(() => ({}))) as {
      success?: boolean
      result?: { id?: string; status?: string }
    }

    if (!response.ok || !body.success) {
      return { ok: false, reason: `cloudflare_http_${response.status}` }
    }

    return {
      ok: true,
      id: body.result?.id,
      status: body.result?.status ?? "pending",
    }
  } catch (error) {
    await captureBackendException(error, {
      area: "cloudflare-saas",
      extra: { action: "registerCustomHostname", hostname },
    })
    return { ok: false, reason: "cloudflare_network_error" }
  } finally {
    clearTimeout(timer)
  }
}

export async function deleteCustomHostname(
  customHostnameId: string
): Promise<CloudflareOperationResult> {
  const cleanId = customHostnameId?.trim()
  if (!cleanId || !/^[a-zA-Z0-9-]{8,64}$/.test(cleanId)) {
    return { ok: false, reason: "invalid_custom_hostname_id" }
  }

  const env = getBackendEnv()
  const token = env.CLOUDFLARE_API_TOKEN?.trim()
  const zoneId = env.CLOUDFLARE_ZONE_ID?.trim()

  if (!token || !zoneId) {
    return { ok: false, skipped: true, reason: "cloudflare_saas_not_configured" }
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), CLOUDFLARE_TIMEOUT_MS)

  try {
    const response = await fetch(
      `${CLOUDFLARE_API_BASE}/zones/${encodeURIComponent(zoneId)}/custom_hostnames/${encodeURIComponent(cleanId)}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        signal: controller.signal,
      }
    )
    if (!response.ok) {
      return { ok: false, reason: `cloudflare_http_${response.status}` }
    }
    return { ok: true, id: cleanId }
  } catch (error) {
    await captureBackendException(error, {
      area: "cloudflare-saas",
      extra: { action: "deleteCustomHostname" },
    })
    return { ok: false, reason: "cloudflare_network_error" }
  } finally {
    clearTimeout(timer)
  }
}

export async function syncDomainToEdgeKv(
  rawHostname: string,
  record: TenantKvRecord
): Promise<CloudflareOperationResult> {
  const hostname = normalizeCustomHostname(rawHostname)
  if (!hostname) {
    return { ok: false, reason: "invalid_hostname" }
  }

  const env = getBackendEnv()
  const token = env.CLOUDFLARE_API_TOKEN?.trim()
  const accountId = env.CLOUDFLARE_ACCOUNT_ID?.trim()
  const namespaceId = env.CLOUDFLARE_TENANT_KV_NAMESPACE_ID?.trim()

  if (!token || !accountId || !namespaceId) {
    return { ok: false, skipped: true, reason: "cloudflare_kv_not_configured" }
  }

  const key = `host:${hostname}`
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), CLOUDFLARE_TIMEOUT_MS)

  try {
    const response = await fetch(
      `${CLOUDFLARE_API_BASE}/accounts/${encodeURIComponent(accountId)}/storage/kv/namespaces/${encodeURIComponent(namespaceId)}/values/${encodeURIComponent(key)}`,
      {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(record),
        signal: controller.signal,
      }
    )
    if (!response.ok) {
      return { ok: false, reason: `cloudflare_kv_http_${response.status}` }
    }
    return { ok: true, id: key }
  } catch (error) {
    await captureBackendException(error, {
      area: "cloudflare-kv",
      storeId: record.storeId,
      extra: { action: "syncDomainToEdgeKv", hostname },
    })
    return { ok: false, reason: "cloudflare_kv_network_error" }
  } finally {
    clearTimeout(timer)
  }
}

export async function removeDomainFromEdgeKv(
  rawHostname: string
): Promise<CloudflareOperationResult> {
  const hostname = normalizeCustomHostname(rawHostname)
  if (!hostname) {
    return { ok: false, reason: "invalid_hostname" }
  }

  const env = getBackendEnv()
  const token = env.CLOUDFLARE_API_TOKEN?.trim()
  const accountId = env.CLOUDFLARE_ACCOUNT_ID?.trim()
  const namespaceId = env.CLOUDFLARE_TENANT_KV_NAMESPACE_ID?.trim()

  if (!token || !accountId || !namespaceId) {
    return { ok: false, skipped: true, reason: "cloudflare_kv_not_configured" }
  }

  const key = `host:${hostname}`
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), CLOUDFLARE_TIMEOUT_MS)

  try {
    const response = await fetch(
      `${CLOUDFLARE_API_BASE}/accounts/${encodeURIComponent(accountId)}/storage/kv/namespaces/${encodeURIComponent(namespaceId)}/values/${encodeURIComponent(key)}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        signal: controller.signal,
      }
    )
    if (!response.ok) {
      return { ok: false, reason: `cloudflare_kv_http_${response.status}` }
    }
    return { ok: true, id: key }
  } catch (error) {
    await captureBackendException(error, {
      area: "cloudflare-kv",
      extra: { action: "removeDomainFromEdgeKv", hostname },
    })
    return { ok: false, reason: "cloudflare_kv_network_error" }
  } finally {
    clearTimeout(timer)
  }
}
