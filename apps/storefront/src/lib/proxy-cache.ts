import type { HttpTypes } from "@medusajs/types"

export const STORE_LOOKUP_TTL_OK_MS = 10_000
export const STORE_LOOKUP_TTL_MISS_MS = 3_000
export const REGION_MAP_TTL_MS = 300_000

export type CachedTenantCheck = {
  exists: boolean
  defaultCountryCode?: string
  expiresAt: number
}

const tenantLookupCache = new Map<string, CachedTenantCheck>()

const regionMapCache = {
  regionMap: new Map<string, HttpTypes.StoreRegion>(),
  regionMapUpdated: 0,
}

export function getCachedTenantCheck(
  slug: string,
  now = Date.now()
): { exists: boolean; defaultCountryCode?: string } | null {
  const normalized = slug.trim().toLowerCase()
  const cached = tenantLookupCache.get(normalized)
  if (!cached) {
    return null
  }
  if (cached.expiresAt <= now) {
    tenantLookupCache.delete(normalized)
    return null
  }
  return {
    exists: cached.exists,
    defaultCountryCode: cached.defaultCountryCode,
  }
}

export function setCachedTenantCheck(
  slug: string,
  value: { exists: boolean; defaultCountryCode?: string },
  now = Date.now()
): void {
  const normalized = slug.trim().toLowerCase()
  if (tenantLookupCache.size > 500) {
    for (const [key, entry] of tenantLookupCache.entries()) {
      if (entry.expiresAt <= now) {
        tenantLookupCache.delete(key)
      }
    }
  }
  tenantLookupCache.set(normalized, {
    exists: value.exists,
    defaultCountryCode: value.defaultCountryCode,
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
