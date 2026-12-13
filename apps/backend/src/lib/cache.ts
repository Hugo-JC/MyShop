import Redis from "ioredis"
import { getBackendEnv } from "./env"

const MAX_MEMORY_CACHE_ENTRIES = 1000
const REDIS_RETRY_COOLDOWN_MS = 15_000
const VERSION_KEY_PREFIX = "mystore:nsver:"

const memoryCache = new Map<string, { value: string; expiresAt: number }>()
const memoryNamespaceVersions = new Map<string, number>()

let redisClient: Redis | null = null
let redisCooldownUntil = 0

let cacheHits = 0
let cacheMisses = 0
let cacheWrites = 0
let cacheInvalidations = 0

function getCacheRedis(): Redis | null {
  const env = getBackendEnv()
  if (!env.REDIS_URL || Date.now() < redisCooldownUntil) {
    return null
  }
  if (!redisClient) {
    try {
      redisClient = new Redis(env.REDIS_URL, {
        lazyConnect: true,
        maxRetriesPerRequest: 1,
        enableReadyCheck: false,
      })
      redisClient.on("error", () => {
        redisCooldownUntil = Date.now() + REDIS_RETRY_COOLDOWN_MS
      })
      redisClient.on("ready", () => {
        redisCooldownUntil = 0
      })
    } catch {
      redisCooldownUntil = Date.now() + REDIS_RETRY_COOLDOWN_MS
      return null
    }
  }
  return redisClient
}

export async function getCachedJson<T>(key: string): Promise<T | null> {
  const redis = getCacheRedis()
  if (redis) {
    try {
      const raw = await redis.get(key)
      if (raw) {
        cacheHits += 1
        return JSON.parse(raw) as T
      }
      cacheMisses += 1
      return null
    } catch {
      redisCooldownUntil = Date.now() + REDIS_RETRY_COOLDOWN_MS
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
): Promise<void> {
  const serialized = JSON.stringify(value)
  cacheWrites += 1

  const redis = getCacheRedis()
  if (redis) {
    try {
      await redis.set(key, serialized, "EX", ttlSeconds)
      return
    } catch {
      redisCooldownUntil = Date.now() + REDIS_RETRY_COOLDOWN_MS
    }
  }

  const now = Date.now()
  if (memoryCache.size >= MAX_MEMORY_CACHE_ENTRIES) {
    for (const [entryKey, entry] of memoryCache.entries()) {
      if (entry.expiresAt <= now) {
        memoryCache.delete(entryKey)
      }
    }
    if (memoryCache.size >= MAX_MEMORY_CACHE_ENTRIES) {
      const firstKey = memoryCache.keys().next().value
      if (firstKey) {
        memoryCache.delete(firstKey)
      }
    }
  }
  memoryCache.set(key, {
    value: serialized,
    expiresAt: now + ttlSeconds * 1000,
  })
}

export async function deleteCachedKey(key: string): Promise<void> {
  cacheInvalidations += 1
  const redis = getCacheRedis()
  if (redis) {
    try {
      await redis.del(key)
    } catch {
      redisCooldownUntil = Date.now() + REDIS_RETRY_COOLDOWN_MS
    }
  }
  memoryCache.delete(key)
}

export async function invalidateCachePrefix(prefix: string): Promise<number> {
  let deleted = 0
  const redis = getCacheRedis()
  if (redis) {
    try {
      let cursor = "0"
      do {
        const [nextCursor, keys] = await redis.scan(
          cursor,
          "MATCH",
          `${prefix}*`,
          "COUNT",
          100
        )
        cursor = nextCursor
        if (keys.length > 0) {
          deleted += await redis.del(...keys)
        }
      } while (cursor !== "0")
    } catch {
      redisCooldownUntil = Date.now() + REDIS_RETRY_COOLDOWN_MS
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
  const redis = getCacheRedis()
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
      redisCooldownUntil = Date.now() + REDIS_RETRY_COOLDOWN_MS
    }
  }

  return memoryNamespaceVersions.get(namespace) ?? 1
}

export async function bumpCacheNamespaceVersion(
  namespace: string
): Promise<number> {
  const versionKey = `${VERSION_KEY_PREFIX}${namespace}`
  cacheInvalidations += 1

  const redis = getCacheRedis()
  if (redis) {
    try {
      const nextVersion = await redis.incr(versionKey)
      memoryNamespaceVersions.set(namespace, nextVersion)
      return nextVersion
    } catch {
      redisCooldownUntil = Date.now() + REDIS_RETRY_COOLDOWN_MS
    }
  }

  const next = (memoryNamespaceVersions.get(namespace) ?? 1) + 1
  memoryNamespaceVersions.set(namespace, next)
  return next
}

export function getCacheHealthStats() {
  const now = Date.now()
  const totalLookups = cacheHits + cacheMisses
  const hitRate =
    totalLookups > 0 ? Number((cacheHits / totalLookups).toFixed(4)) : 0

  return {
    provider: redisClient && now >= redisCooldownUntil ? "redis" : "memory",
    memoryEntries: memoryCache.size,
    hits: cacheHits,
    misses: cacheMisses,
    writes: cacheWrites,
    invalidations: cacheInvalidations,
    hitRate,
  }
}
