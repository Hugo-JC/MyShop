export const MAX_UPSTASH_VALUE_BYTES = 32 * 1024 // 32 KB cap protects 250 MB quota
export const DEFAULT_CACHE_TTL_SECONDS = 300 // 5 minutes
export const MIN_CACHE_TTL_SECONDS = 10
export const MAX_CACHE_TTL_SECONDS = 3600 // 1 hour max for ephemeral cache

export function isValidUpstashRestUrl(rawUrl?: string | null): boolean {
  const trimmed = rawUrl?.trim()
  if (!trimmed) return false
  try {
    const parsed = new URL(trimmed)
    return parsed.protocol === "https:" && Boolean(parsed.hostname) && !parsed.username && !parsed.password
  } catch {
    return false
  }
}

export function clampCacheTtl(rawTtlSeconds?: number): number {
  if (typeof rawTtlSeconds !== "number" || !Number.isFinite(rawTtlSeconds)) {
    return DEFAULT_CACHE_TTL_SECONDS
  }
  const rounded = Math.round(rawTtlSeconds)
  if (rounded < MIN_CACHE_TTL_SECONDS) return MIN_CACHE_TTL_SECONDS
  if (rounded > MAX_CACHE_TTL_SECONDS) return MAX_CACHE_TTL_SECONDS
  return rounded
}

function sanitizeKeySegment(raw: string, maxLen: number): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, maxLen)
}

/**
 * Compact, tenant-scoped Redis key (`ms:<tenant>:<namespace>:<key>`) to avoid
 * cross-tenant cache collisions and keep memory overhead tiny on 250 MB plans.
 */
export function buildTenantCacheKey(
  tenantSlug: string,
  namespace: string,
  key: string
): string {
  const safeTenant = sanitizeKeySegment(tenantSlug, 48) || "default"
  const safeNs = sanitizeKeySegment(namespace, 24) || "kv"
  const safeKey = sanitizeKeySegment(key, 96) || "item"
  return `ms:${safeTenant}:${safeNs}:${safeKey}`
}

export function measureUtf8Bytes(serialized: string): number {
  return new TextEncoder().encode(serialized).byteLength
}

export function serializeWithinBudget(
  value: unknown,
  maxBytes: number = MAX_UPSTASH_VALUE_BYTES
): string | null {
  try {
    const serialized = JSON.stringify(value)
    if (typeof serialized !== "string") return null
    if (measureUtf8Bytes(serialized) > maxBytes) {
      return null
    }
    return serialized
  } catch {
    return null
  }
}
