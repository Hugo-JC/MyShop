import Redis, { type RedisOptions } from "ioredis"
import { getBackendEnv } from "./env"

const REDIS_RETRY_COOLDOWN_MS = 15_000
const DEFAULT_CONNECT_TIMEOUT_MS = 2500
const DEFAULT_COMMAND_TIMEOUT_MS = 2000

let sharedClient: Redis | null = null
let sharedClientUrl: string | null = null
let sharedCooldownUntil = 0

function buildBaseOptions(extra?: RedisOptions): RedisOptions {
  return {
    lazyConnect: true,
    enableReadyCheck: false,
    connectTimeout: DEFAULT_CONNECT_TIMEOUT_MS,
    commandTimeout: DEFAULT_COMMAND_TIMEOUT_MS,
    maxRetriesPerRequest: 1,
    retryStrategy: (times) => Math.min(times * 500, 5000),
    ...extra,
  }
}

/**
 * Returns the single shared Redis command client used by cache, rate limiting,
 * Pub/Sub publishing, and lightweight Streams replay. Eliminates duplicate TCP
 * connections per backend process.
 */
export function getSharedRedisClient(now = Date.now()): Redis | null {
  const env = getBackendEnv()
  const url = env.REDIS_URL?.trim()
  if (!url || now < sharedCooldownUntil) {
    return null
  }

  if (sharedClient && sharedClientUrl !== url) {
    try {
      sharedClient.disconnect()
    } catch {
      // ignore disconnect errors during reconfiguration
    }
    sharedClient = null
    sharedClientUrl = null
  }

  if (!sharedClient) {
    try {
      const client = new Redis(url, buildBaseOptions())
      client.on("error", () => {
        sharedCooldownUntil = Date.now() + REDIS_RETRY_COOLDOWN_MS
      })
      client.on("ready", () => {
        sharedCooldownUntil = 0
      })
      sharedClient = client
      sharedClientUrl = url
    } catch {
      sharedCooldownUntil = Date.now() + REDIS_RETRY_COOLDOWN_MS
      return null
    }
  }

  return sharedClient
}

/**
 * Marks the shared Redis connection temporarily degraded after a command error.
 */
export function tripSharedRedisCooldown(now = Date.now()): void {
  sharedCooldownUntil = now + REDIS_RETRY_COOLDOWN_MS
}

export function isSharedRedisHealthy(now = Date.now()): boolean {
  return Boolean(sharedClient) && now >= sharedCooldownUntil
}

export function getSharedRedisStatus(now = Date.now()) {
  const configured = Boolean(getBackendEnv().REDIS_URL?.trim())
  const healthy = isSharedRedisHealthy(now)
  return {
    configured,
    connected: sharedClient?.status === "ready",
    status: sharedClient?.status ?? "uninitialized",
    degraded: configured && now < sharedCooldownUntil,
    cooldownRemainingMs:
      now < sharedCooldownUntil ? Math.max(0, sharedCooldownUntil - now) : 0,
    healthy,
  }
}

/**
 * Creates a dedicated Redis connection for blocking Pub/Sub subscriptions
 * (`psubscribe`) so the shared command client is never put in subscriber mode.
 */
export function createRedisSubscriberClient(): Redis | null {
  const env = getBackendEnv()
  const url = env.REDIS_URL?.trim()
  if (!url) {
    return null
  }
  try {
    return new Redis(
      url,
      buildBaseOptions({
        // Subscribers stay open waiting for messages and must not trigger commandTimeout
        commandTimeout: undefined,
      })
    )
  } catch {
    return null
  }
}

/**
 * Creates a dedicated Redis connection for BullMQ workers/queues only when
 * explicitly needed (`maxRetriesPerRequest: null` is required by BullMQ).
 */
export function createBullRedisClient(): Redis | null {
  const env = getBackendEnv()
  const url = env.REDIS_URL?.trim()
  if (!url) {
    return null
  }
  try {
    return new Redis(
      url,
      buildBaseOptions({
        maxRetriesPerRequest: null,
        commandTimeout: undefined,
      })
    )
  } catch {
    return null
  }
}
