import { MedusaError } from "@medusajs/framework/utils"
import { getBackendEnv } from "./env"
import { captureBackendException } from "./observability"

const MEILISEARCH_TIMEOUT_MS = 4000

export function normalizeMeilisearchHost(rawHost?: string | null): string | null {
  const trimmed = rawHost?.trim()
  if (!trimmed) {
    return null
  }
  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    return null
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return null
  }
  if (parsed.username || parsed.password) {
    return null
  }
  const hostname = parsed.hostname.toLowerCase()
  if (
    hostname === "169.254.169.254" ||
    hostname === "metadata.google.internal"
  ) {
    return null
  }
  return trimmed.replace(/\/+$/, "")
}

export function escapeMeilisearchFilterValue(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/[\r\n]/g, "")
}

export type TenantSearchFilterOptions = {
  salesChannelId: string
  status?: "published" | "draft" | "proposed" | "rejected"
  categoryIds?: string[]
  extraSafeEqFilters?: Array<{ field: string; value: string }>
}

const SAFE_FILTER_FIELD_PATTERN = /^[a-zA-Z_][a-zA-Z0-9_.]{0,63}$/

export function buildTenantSearchFilter(
  options: TenantSearchFilterOptions
): string {
  const channelId = options.salesChannelId?.trim()
  if (!channelId) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "salesChannelId is required to build a tenant search filter"
    )
  }

  const clauses: string[] = [
    `sales_channel_ids = "${escapeMeilisearchFilterValue(channelId)}"`,
  ]

  if (options.status) {
    clauses.push(`status = "${escapeMeilisearchFilterValue(options.status)}"`)
  }

  if (options.categoryIds && options.categoryIds.length > 0) {
    const cleanCategories = options.categoryIds
      .map((id) => id.trim())
      .filter(Boolean)
      .map((id) => `category.id = "${escapeMeilisearchFilterValue(id)}"`)
    if (cleanCategories.length === 1) {
      clauses.push(cleanCategories[0])
    } else if (cleanCategories.length > 1) {
      clauses.push(`(${cleanCategories.join(" OR ")})`)
    }
  }

  if (options.extraSafeEqFilters && options.extraSafeEqFilters.length > 0) {
    for (const pair of options.extraSafeEqFilters) {
      const field = pair.field?.trim()
      const value = pair.value?.trim()
      if (!field || !value || !SAFE_FILTER_FIELD_PATTERN.test(field)) {
        continue
      }
      if (field === "sales_channel_ids") {
        continue
      }
      clauses.push(`${field} = "${escapeMeilisearchFilterValue(value)}"`)
    }
  }

  return clauses.join(" AND ")
}

export function isMeilisearchConfiguredFromEnv(): boolean {
  const env = getBackendEnv()
  return Boolean(
    normalizeMeilisearchHost(env.MEILISEARCH_HOST) &&
      env.MEILISEARCH_API_KEY?.trim()
  )
}

export async function checkMeilisearchHealth(): Promise<{
  configured: boolean
  healthy: boolean
  status?: string
  indexName: string
}> {
  const env = getBackendEnv()
  const host = normalizeMeilisearchHost(env.MEILISEARCH_HOST)
  const indexName = env.MEILISEARCH_PRODUCT_INDEX || "products"

  if (!host) {
    return { configured: false, healthy: false, indexName }
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), MEILISEARCH_TIMEOUT_MS)

  try {
    const response = await fetch(`${host}/health`, {
      method: "GET",
      signal: controller.signal,
    })
    if (!response.ok) {
      return { configured: true, healthy: false, status: `http_${response.status}`, indexName }
    }
    const body = (await response.json().catch(() => ({}))) as { status?: string }
    return {
      configured: true,
      healthy: body.status === "available",
      status: body.status ?? "unknown",
      indexName,
    }
  } catch {
    return { configured: true, healthy: false, status: "unreachable", indexName }
  } finally {
    clearTimeout(timer)
  }
}

export async function triggerMeilisearchReindex(payload: {
  reason: string
  productIds?: string[]
  storeId?: string
}): Promise<{ ok: boolean; skipped?: boolean; reason?: string }> {
  const env = getBackendEnv()
  const host = normalizeMeilisearchHost(env.MEILISEARCH_HOST)
  const apiKey = env.MEILISEARCH_API_KEY?.trim()
  const indexName = env.MEILISEARCH_PRODUCT_INDEX || "products"

  if (!host || !apiKey) {
    return { ok: false, skipped: true, reason: "meilisearch_not_configured" }
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), MEILISEARCH_TIMEOUT_MS)

  try {
    const response = await fetch(
      `${host}/indexes/${encodeURIComponent(indexName)}/settings/filterable-attributes`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify([
          "sales_channel_ids",
          "status",
          "category.id",
          "category.name",
          "labels.value",
          "option_values.value",
        ]),
        signal: controller.signal,
      }
    )

    if (!response.ok) {
      return { ok: false, reason: `meilisearch_http_${response.status}` }
    }

    return { ok: true, reason: payload.reason }
  } catch (error) {
    await captureBackendException(error, {
      area: "meilisearch-client",
      storeId: payload.storeId,
      extra: { reason: payload.reason },
    })
    return { ok: false, reason: "meilisearch_network_error" }
  } finally {
    clearTimeout(timer)
  }
}
