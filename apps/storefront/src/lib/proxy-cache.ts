import type { HttpTypes } from "@medusajs/types"

export const STORE_LOOKUP_TTL_OK_MS = 30_000
export const STORE_LOOKUP_TTL_MISS_MS = 5_000
export const REGION_MAP_TTL_MS = 300_000
const MAX_TENANT_CACHE_ENTRIES = 500

const STATIC_ASSET_EXTENSION_RE =
  /\.(?:png|jpe?g|gif|webp|avif|svg|ico|css|js|mjs|cjs|map|woff2?|ttf|otf|eot|txt|xml|json|webmanifest|mp4|webm|pdf)$/i

export type CachedTenantCheck = {
  exists: boolean
  defaultCountryCode?: string
  etag?: string
  expiresAt: number
}

const tenantLookupCache = new Map<string, CachedTenantCheck>()
const inFlightProxyLookups = new Map<string, Promise<unknown>>()

const regionMapCache = {
  regionMap: new Map<string, HttpTypes.StoreRegion>(),
  regionMapUpdated: 0,
}

/**
 * Only treats known static file extensions as static assets so dynamic routes
 * or product slugs containing dots (e.g. `/products/garrafa-1.5l`) are still
 * routed through the tenant proxy properly.
 */
export function isStaticAssetPath(pathname: string): boolean {
  if (!pathname || pathname === "/") {
    return false
  }
  const cleanPath = pathname.split("?")[0].split("#")[0]
  return STATIC_ASSET_EXTENSION_RE.test(cleanPath)
}

/**
 * Coalesces concurrent proxy lookups for the same key into one upstream fetch.
 */
export async function withProxySingleflight<T>(
  key: string,
  loader: () => Promise<T>
): Promise<T> {
  const existing = inFlightProxyLookups.get(key) as Promise<T> | undefined
  if (existing) {
    return existing
  }
  const promise = Promise.resolve()
    .then(loader)
    .finally(() => {
      if (inFlightProxyLookups.get(key) === promise) {
        inFlightProxyLookups.delete(key)
      }
    })
  inFlightProxyLookups.set(key, promise)
  return promise
}

export function getCachedTenantCheck(
  slug: string,
  now = Date.now()
): { exists: boolean; defaultCountryCode?: string; etag?: string } | null {
  const normalized = slug.trim().toLowerCase()
  const cached = tenantLookupCache.get(normalized)
  if (!cached) {
    return null
  }
  if (cached.expiresAt <= now) {
    tenantLookupCache.delete(normalized)
    return null
  }
  // Refresh LRU recency
  tenantLookupCache.delete(normalized)
  tenantLookupCache.set(normalized, cached)
  return {
    exists: cached.exists,
    ...(cached.defaultCountryCode !== undefined
      ? { defaultCountryCode: cached.defaultCountryCode }
      : {}),
    ...(cached.etag !== undefined ? { etag: cached.etag } : {}),
  }
}

export function setCachedTenantCheck(
  slug: string,
  value: { exists: boolean; defaultCountryCode?: string; etag?: string },
  now = Date.now()
): void {
  const normalized = slug.trim().toLowerCase()
  if (tenantLookupCache.has(normalized)) {
    tenantLookupCache.delete(normalized)
  } else if (tenantLookupCache.size >= MAX_TENANT_CACHE_ENTRIES) {
    for (const [key, entry] of tenantLookupCache.entries()) {
      if (entry.expiresAt <= now) {
        tenantLookupCache.delete(key)
      }
    }
    while (tenantLookupCache.size >= MAX_TENANT_CACHE_ENTRIES) {
      const oldestKey = tenantLookupCache.keys().next().value
      if (!oldestKey) break
      tenantLookupCache.delete(oldestKey)
    }
  }
  tenantLookupCache.set(normalized, {
    exists: value.exists,
    defaultCountryCode: value.defaultCountryCode,
    etag: value.etag,
    expiresAt:
      now + (value.exists ? STORE_LOOKUP_TTL_OK_MS : STORE_LOOKUP_TTL_MISS_MS),
  })
}

export function getRegionMapCacheState() {
  return regionMapCache
}

export function isRegionMapFresh(now = Date.now()): boolean {
  return (
    Boolean(regionMapCache.regionMap.keys().next().value) &&
    regionMapCache.regionMapUpdated > now - REGION_MAP_TTL_MS
  )
}

export function invalidateProxyCaches(options?: {
  storeSlug?: string
  purgeRegions?: boolean
}): { purgedTenants: number; purgedRegions: boolean } {
  let purgedTenants = 0
  if (options?.storeSlug) {
    const key = options.storeSlug.trim().toLowerCase()
    if (tenantLookupCache.delete(key)) {
      purgedTenants = 1
    }
  } else {
    purgedTenants = tenantLookupCache.size
    tenantLookupCache.clear()
  }

  let purgedRegions = false
  if (options?.purgeRegions) {
    regionMapCache.regionMap.clear()
    regionMapCache.regionMapUpdated = 0
    purgedRegions = true
  }

  return { purgedTenants, purgedRegions }
}
