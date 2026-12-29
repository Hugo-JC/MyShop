import "server-only"
import { Ratelimit } from "@upstash/ratelimit"
import { Redis } from "@upstash/redis"
import {
  buildTenantCacheKey,
  clampCacheTtl,
  isValidUpstashRestUrl,
  serializeWithinBudget,
} from "./redis-utils"

export { buildTenantCacheKey, clampCacheTtl }

export type RateLimitBucket = "api" | "auth" | "checkout" | "search"

type BucketConfig = {
  requests: number
  window: `${number} ${"s" | "m" | "h"}`
}

const RATE_LIMIT_BUCKETS: Record<RateLimitBucket, BucketConfig> = {
  api: { requests: 120, window: "1 m" },
  auth: { requests: 15, window: "1 m" },
  checkout: { requests: 30, window: "1 m" },
  search: { requests: 60, window: "1 m" },
}

let cachedRedis: Redis | null | undefined
// Local ephemeral cache short-circuits already-blocked identifiers with 0 Redis commands
const ephemeralCache = new Map<string, number>()
const limiters = new Map<RateLimitBucket, Ratelimit>()

export function isUpstashConfigured(): boolean {
  return (
    isValidUpstashRestUrl(process.env.UPSTASH_REDIS_REST_URL) &&
    Boolean(process.env.UPSTASH_REDIS_REST_TOKEN?.trim())
  )
}

export function getUpstashRedis(): Redis | null {
  if (cachedRedis !== undefined) {
    return cachedRedis
  }

  const url = process.env.UPSTASH_REDIS_REST_URL?.trim()
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim()

  if (!isValidUpstashRestUrl(url) || !token) {
    cachedRedis = null
    return null
  }

  cachedRedis = new Redis({
    url: url!,
    token,
  })
  return cachedRedis
}

function getRateLimiter(bucket: RateLimitBucket): Ratelimit | null {
  const redis = getUpstashRedis()
  if (!redis) return null

  const existing = limiters.get(bucket)
  if (existing) return existing

  const config = RATE_LIMIT_BUCKETS[bucket]
  const limiter = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(config.requests, config.window),
    prefix: `ms:rl:${bucket}`,
    ephemeralCache,
    // Keep analytics off to conserve commands & space on 250 MB plans
    analytics: false,
  })
  limiters.set(bucket, limiter)
  return limiter
}

export async function cacheGetJson<T>(key: string): Promise<T | null> {
  const redis = getUpstashRedis()
  if (!redis) return null

  try {
    const raw = await redis.get<T | string>(key)
    if (raw === null || raw === undefined) return null
    if (typeof raw === "string") {
      return JSON.parse(raw) as T
    }
    return raw
  } catch {
    return null
  }
}

export async function cacheSetJson(
  key: string,
  value: unknown,
  ttlSeconds?: number
): Promise<boolean> {
  const redis = getUpstashRedis()
  if (!redis) return false

  const payload = serializeWithinBudget(value)
  if (!payload) return false

  try {
    await redis.set(key, payload, { ex: clampCacheTtl(ttlSeconds) })
    return true
  } catch {
    return false
  }
}

export async function cacheDel(key: string): Promise<void> {
  const redis = getUpstashRedis()
  if (!redis) return

  try {
    await redis.del(key)
  } catch {
    // Non-blocking cache invalidation
  }
}

export type EdgeRateLimitResult = {
  allowed: boolean
  limit: number
  remaining: number
  reset: number
  degraded: boolean
}

export async function checkEdgeRateLimit(
  bucket: RateLimitBucket,
  identifier: string
): Promise<EdgeRateLimitResult> {
  const config = RATE_LIMIT_BUCKETS[bucket]
  const limiter = getRateLimiter(bucket)
  if (!limiter) {
    return {
      allowed: true,
      limit: config.requests,
      remaining: config.requests,
      reset: Date.now() + 60_000,
      degraded: true,
    }
  }

  try {
    const result = await limiter.limit(identifier.trim() || "anonymous")
    return {
      allowed: result.success,
      limit: result.limit,
      remaining: result.remaining,
      reset: result.reset,
      degraded: false,
    }
  } catch {
    return {
      allowed: true,
      limit: config.requests,
      remaining: config.requests,
      reset: Date.now() + 60_000,
      degraded: true,
    }
  }
}
