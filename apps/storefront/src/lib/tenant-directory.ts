import {
  getCachedTenantDirectory,
  setCachedTenantDirectory,
  type CachedTenantEntry,
} from "@lib/proxy-cache"
import { normalizeTenantSlug } from "@lib/tenant"

const BACKEND_URL = (
  process.env.MEDUSA_BACKEND_URL ||
  process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL ||
  "http://localhost:9000"
).replace(/\/+$/, "")
const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY || ""

const DIRECTORY_TIMEOUT_MS = 2_500
const DIRECTORY_FAILURE_TTL_MS = 5_000

export type TenantDirectory = Map<string, CachedTenantEntry>

let inFlight: Promise<TenantDirectory | null> | null = null

export function parseTenantDirectoryPayload(payload: unknown): TenantDirectory {
  const stores = (payload as { stores?: unknown } | null)?.stores
  const entries: TenantDirectory = new Map()
  if (!Array.isArray(stores)) return entries

  for (const raw of stores) {
    const row = raw as {
      slug?: unknown
      default_country_code?: unknown
    } | null
    const slug = normalizeTenantSlug(
      typeof row?.slug === "string" ? row.slug : null
    )
    if (!slug || entries.has(slug)) continue

    const country =
      typeof row?.default_country_code === "string"
        ? row.default_country_code.trim().toLowerCase()
        : ""
    entries.set(slug, {
      defaultCountryCode: /^[a-z]{2}$/.test(country) ? country : "dk",
    })
  }

  return entries
}

async function fetchTenantDirectory(): Promise<TenantDirectory | null> {
  if (!PUBLISHABLE_KEY) return null

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), DIRECTORY_TIMEOUT_MS)
  try {
    const response = await fetch(`${BACKEND_URL}/store/mystore/directory`, {
      method: "GET",
      headers: { "x-publishable-api-key": PUBLISHABLE_KEY },
      cache: "no-store",
      signal: controller.signal,
    })
    if (!response.ok) return null
    return parseTenantDirectoryPayload(await response.json())
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Active store directory backed by `GET /store/mystore/directory`, cached
 * for 60s per instance. Failures are negative-cached briefly and return null
 * so callers can fall back to development-only configuration.
 */
export async function getTenantDirectory(
  now = Date.now()
): Promise<TenantDirectory | null> {
  const cached = getCachedTenantDirectory(now)
  if (cached) return cached

  if (!inFlight) {
    inFlight = fetchTenantDirectory()
      .then((entries) => {
        if (entries) {
          setCachedTenantDirectory(entries)
        } else {
          setCachedTenantDirectory(new Map(), { ttlMs: DIRECTORY_FAILURE_TTL_MS })
        }
        return entries
      })
      .finally(() => {
        inFlight = null
      })
  }

  return inFlight
}
