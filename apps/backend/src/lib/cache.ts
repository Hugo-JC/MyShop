import Redis from "ioredis"
import { getBackendEnv } from "./env"

const memoryCache = new Map<string, { value: string; expiresAt: number }>()

let redisClient: Redis | null = null
let redisUnavailable = false

function getCacheRedis(): Redis | null {
  const env = getBackendEnv()
  if (!env.REDIS_URL || redisUnavailable) {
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
        redisUnavailable = true
      })
    } catch {
      redisUnavailable = true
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
        return JSON.parse(raw) as T
      }
    } catch {
      // Fall through to memory cache
    }
  }

  const entry = memoryCache.get(key)
  if (!entry) return null
  if (entry.expiresAt <= Date.now()) {
    memoryCache.delete(key)
    return null
  }
  try {
    return JSON.parse(entry.value) as T
  } catch {
    return null
  }
}

export async function setCachedJson<T>(
  key: string,
  value: T,
  ttlSeconds = 120
): Promise<void> {
  const serialized = JSON.stringify(value)
  const redis = getCacheRedis()
  if (redis) {
    try {
      await redis.set(key, serialized, "EX", ttlSeconds)
      return
    } catch {
      // Fall through to memory cache
    }
  }

  if (memoryCache.size > 1000) {
    const firstKey = memoryCache.keys().next().value
    if (firstKey) {
      memoryCache.delete(firstKey)
    }
  }
  memoryCache.set(key, {
    value: serialized,
    expiresAt: Date.now() + ttlSeconds * 1000,
  })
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
      // ignore redis errors
    }
  }

  for (const key of memoryCache.keys()) {
    if (key.startsWith(prefix)) {
      memoryCache.delete(key)
      deleted += 1
    }
  }
  return deleted
}

export function getCacheHealthStats() {
  return {
    provider: redisClient && !redisUnavailable ? "redis" : "memory",
    memoryEntries: memoryCache.size,
  }
}
