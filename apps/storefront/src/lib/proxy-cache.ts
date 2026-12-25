import type { HttpTypes } from "@medusajs/types"

export const TENANT_DIRECTORY_TTL_MS = 60_000
export const REGION_MAP_TTL_MS = 300_000

export type CachedTenantEntry = {
  defaultCountryCode: string
}

const tenantDirectoryCache = {
  entries: new Map<string, CachedTenantEntry>(),
  expiresAt: 0,
}

const regionMapCache = {
  regionMap: new Map<string, HttpTypes.StoreRegion>(),
  regionMapUpdated: 0,
}

export function getCachedTenantDirectory(
  now = Date.now()
): Map<string, CachedTenantEntry> | null {
  if (tenantDirectoryCache.expiresAt <= now) {
    return null
  }
  return tenantDirectoryCache.entries
}

export function setCachedTenantDirectory(
  entries: Map<string, CachedTenantEntry>,
  options?: { now?: number; ttlMs?: number }
): void {
  const now = options?.now ?? Date.now()
  tenantDirectoryCache.entries = new Map(entries)
  tenantDirectoryCache.expiresAt =
    now + (options?.ttlMs ?? TENANT_DIRECTORY_TTL_MS)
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
}): { purgedDirectory: boolean; purgedRegions: boolean } {
  const purgedDirectory =
    tenantDirectoryCache.expiresAt > 0 ||
    tenantDirectoryCache.entries.size > 0
  tenantDirectoryCache.entries = new Map()
  tenantDirectoryCache.expiresAt = 0

  let purgedRegions = false
  if (options?.purgeRegions) {
    regionMapCache.regionMap.clear()
    regionMapCache.regionMapUpdated = 0
    purgedRegions = true
  }

  return { purgedDirectory, purgedRegions }
}
