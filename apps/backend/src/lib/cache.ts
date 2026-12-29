import { withSingleflight } from "./circuit-breaker"
import {
  getSharedRedisClient,
  isSharedRedisHealthy,
  tripSharedRedisCooldown,
} from "./redis-pool"

const MAX_MEMORY_CACHE_ENTRIES = 1000
const MAX_CACHE_ENTRY_BYTES = 65_536
const MAX_SCAN_ITERATIONS = 10
const VERSION_KEY_PREFIX = "ms:v1:nsver:"
const STORE_CATALOG_VERSION_PREFIX = "ms:v1:nsver:catalog:store:"

const memoryCache = new Map<string, { value: string; expiresAt: number }>()
const memoryNamespaceVersions = new Map<string, number>()

let cacheHits = 0
let cacheMisses = 0
let cacheWrites = 0
let cacheSkippedOversize = 0
let cacheInvalidations = 0

function setMemoryEntry(key: string, serialized: string, ttlSeconds: number): void {
  const now = Date.now()
  if (memoryCache.has(key)) {
    memoryCache.delete(key)
  } else if (memoryCache.size >= MAX_MEMORY_CACHE_ENTRIES) {
    for (const [entryKey, entry] of memoryCache.entries()) {
      if (entry.expiresAt <= now) {
        memoryCache.delete(entryKey)
      }
    }
    if (memoryCache.size >= MAX_MEMORY_CACHE_ENTRIES) {
      const oldestKey = memoryCache.keys().next().value
      if (oldestKey) {
        memoryCache.delete(oldestKey)
      }
    }
  }

  memoryCache.set(key, {
    value: serialized,
    expiresAt: now + Math.max(1, ttlSeconds) * 1000,
  })
}

export async function getCachedJson<T>(key: string): Promise<T | null> {
  const redis = getSharedRedisClient()
  if (redis) {
    try {
      const raw = await redis.get(key)
      if (raw) {
        cacheHits += 1
        return JSON.parse(raw) as T
      }
      // Fall through to L1 memory only when Redis is healthy? No, Redis miss is authoritative.
      cacheMisses += 1
      return null
    } catch {
      tripSharedRedisCooldown()
    }
  }

  const entry = memoryCache.get(key)
  if (!entry) {
    cacheMisses += 1
    return null
  }
  if (entry.expiresAt <= Date.now()) {
    memoryCache.delete(key)
    cacheMisses += 1
    return null
  }
  try {
    const parsed = JSON.parse(entry.value) as T
    // Refresh LRU recency on hit
    memoryCache.delete(key)
    memoryCache.set(key, entry)
    cacheHits += 1
    return parsed
  } catch {
    memoryCache.delete(key)
    cacheMisses += 1
    return null
  }
}

export async function setCachedJson<T>(
  key: string,
  value: T,
  ttlSeconds = 120
): Promise<boolean> {
  let serialized: string
  try {
    serialized = JSON.stringify(value)
  } catch {
    return false
  }

  if (Buffer.byteLength(serialized, "utf8") > MAX_CACHE_ENTRY_BYTES) {
    cacheSkippedOversize += 1
    return false
  }

  const safeTtl = Math.max(1, Math.trunc(ttlSeconds))
  cacheWrites += 1

  const redis = getSharedRedisClient()
  if (redis) {
    try {
      await redis.set(key, serialized, "EX", safeTtl)
      return true
    } catch {
      tripSharedRedisCooldown()
    }
  }

  setMemoryEntry(key, serialized, safeTtl)
  return true
}

/**
 * Cache-aside helper with singleflight request coalescing so concurrent misses
 * for the same key execute only one loader call against Postgres.
 */
export async function getOrLoadCachedJson<T>(
  key: string,
  ttlSeconds: number,
  loader: () => Promise<T>,
  options?: { shouldCache?: (value: T) => boolean }
): Promise<{ value: T; cacheStatus: "HIT" | "MISS" }> {
  const cached = await getCachedJson<T>(key)
  if (cached !== null) {
    return { value: cached, cacheStatus: "HIT" }
  }

  const value = await withSingleflight(`cache:${key}`, async () => {
    const rechecked = await getCachedJson<T>(key)
    if (rechecked !== null) {
      return rechecked
    }
    const loaded = await loader()
    const allowCache = options?.shouldCache ? options.shouldCache(loaded) : true
    if (allowCache) {
      await setCachedJson(key, loaded, ttlSeconds)
    }
    return loaded
  })

  return { value, cacheStatus: "MISS" }
}

export async function deleteCachedKey(key: string): Promise<void> {
  cacheInvalidations += 1
  const redis = getSharedRedisClient()
  if (redis) {
    try {
      await redis.del(key)
    } catch {
      tripSharedRedisCooldown()
    }
  }
  memoryCache.delete(key)
}

export async function invalidateCachePrefix(prefix: string): Promise<number> {
  let deleted = 0
  const redis = getSharedRedisClient()
  if (redis) {
    try {
      let cursor = "0"
      let iterations = 0
      do {
        const [nextCursor, keys] = await redis.scan(
          cursor,
          "MATCH",
          `${prefix}*`,
          "COUNT",
          100
        )
        cursor = nextCursor
        iterations += 1
        if (keys.length > 0) {
          deleted += await redis.del(...keys)
        }
      } while (cursor !== "0" && iterations < MAX_SCAN_ITERATIONS)
    } catch {
      tripSharedRedisCooldown()
    }
  }

  for (const key of memoryCache.keys()) {
    if (key.startsWith(prefix)) {
      memoryCache.delete(key)
      deleted += 1
    }
  }
  cacheInvalidations += deleted
  return deleted
}

export async function getCacheNamespaceVersion(
  namespace: string
): Promise<number> {
  const versionKey = `${VERSION_KEY_PREFIX}${namespace}`
  const redis = getSharedRedisClient()
  if (redis) {
    try {
      const raw = await redis.get(versionKey)
      if (raw) {
        const parsed = Number.parseInt(raw, 10)
        if (Number.isFinite(parsed) && parsed > 0) {
          memoryNamespaceVersions.set(namespace, parsed)
          return parsed
        }
      }
    } catch {
      tripSharedRedisCooldown()
    }
  }

  return memoryNamespaceVersions.get(namespace) ?? 1
}

export async function bumpCacheNamespaceVersion(
  namespace: string
): Promise<number> {
  const versionKey = `${VERSION_KEY_PREFIX}${namespace}`
  cacheInvalidations += 1

  const redis = getSharedRedisClient()
  if (redis) {
    try {
      const nextVersion = await redis.incr(versionKey)
      memoryNamespaceVersions.set(namespace, nextVersion)
      return nextVersion
    } catch {
      tripSharedRedisCooldown()
    }
  }

  const next = (memoryNamespaceVersions.get(namespace) ?? 1) + 1
  memoryNamespaceVersions.set(namespace, next)
  return next
}

/**
 * Returns the store-scoped catalog cache version so editing one store never
 * invalidates the catalog cache of other stores on the platform.
 */
export async function getStoreCatalogVersion(storeId: string): Promise<number> {
  const cleanStoreId = storeId.trim()
  if (!cleanStoreId) {
    return getCacheNamespaceVersion("catalog")
  }
  return getCacheNamespaceVersion(`catalog:store:${cleanStoreId}`)
}

export async function bumpStoreCatalogVersion(storeId: string): Promise<number> {
  const cleanStoreId = storeId.trim()
  if (!cleanStoreId) {
    return bumpCacheNamespaceVersion("catalog")
  }
  return bumpCacheNamespaceVersion(`catalog:store:${cleanStoreId}`)
}

export function getStoreCatalogVersionKey(storeId: string): string {
  return `${STORE_CATALOG_VERSION_PREFIX}${storeId.trim()}`
}

export function getCacheHealthStats() {
  const totalLookups = cacheHits + cacheMisses
  const hitRate =
    totalLookups > 0 ? Number((cacheHits / totalLookups).toFixed(4)) : 0

  return {
    provider: isSharedRedisHealthy() ? "redis" : "memory",
    memoryEntries: memoryCache.size,
    hits: cacheHits,
    misses: cacheMisses,
    writes: cacheWrites,
    skippedOversize: cacheSkippedOversize,
    invalidations: cacheInvalidations,
    hitRate,
  }
}

export function resetCacheForTests(): void {
  memoryCache.clear()
  memoryNamespaceVersions.clear()
  cacheHits = 0
  cacheMisses = 0
  cacheWrites = 0
  cacheSkippedOversize = 0
  cacheInvalidations = 0
}
