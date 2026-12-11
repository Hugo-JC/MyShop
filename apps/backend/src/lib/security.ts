import crypto from "crypto"
import { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import helmet from "helmet"
import Redis from "ioredis"
import { getAllowedOrigins, getBackendEnv, getTrustedHostList } from "./env"

type MemoryBucket = {
  count: number
  resetAt: number
}

const memoryBuckets = new Map<string, MemoryBucket>()
let totalRateLimitedCount = 0
let totalRequestsTracked = 0

let rateLimitRedis: Redis | null = null
let rateLimitRedisFailed = false

function getRateLimitRedis(): Redis | null {
  const env = getBackendEnv()
  if (!env.REDIS_URL || rateLimitRedisFailed) {
    return null
  }
  if (!rateLimitRedis) {
    try {
      rateLimitRedis = new Redis(env.REDIS_URL, {
        lazyConnect: true,
        maxRetriesPerRequest: 1,
        enableReadyCheck: false,
      })
      rateLimitRedis.on("error", () => {
        rateLimitRedisFailed = true
      })
    } catch {
      rateLimitRedisFailed = true
      return null
    }
  }
  return rateLimitRedis
}

const helmetMiddleware = helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: "cross-origin" },
  referrerPolicy: { policy: "strict-origin-when-cross-origin" },
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
  },
})

export function securityHeadersMiddleware(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  res.setHeader("X-Content-Type-Options", "nosniff")
  res.setHeader(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()"
  )
  return helmetMiddleware(
    req as unknown as Parameters<typeof helmetMiddleware>[0],
    res as unknown as Parameters<typeof helmetMiddleware>[1],
    next as unknown as Parameters<typeof helmetMiddleware>[2]
  )
}

function resolveClientKey(req: MedusaRequest): string {
  const forwarded = req.headers["x-forwarded-for"]
  const ip = Array.isArray(forwarded)
    ? forwarded[0]
    : typeof forwarded === "string"
      ? forwarded.split(",")[0].trim()
      : req.ip || "unknown"

  const actor = (req as { auth_context?: { actor_id?: string } }).auth_context
    ?.actor_id
  return actor ? `actor:${actor}` : `ip:${ip}`
}

export function createRateLimiterMiddleware(options: {
  prefix: string
  max: number
  windowMs: number
}) {
  return async function rateLimiterMiddleware(
    req: MedusaRequest,
    res: MedusaResponse,
    next: MedusaNextFunction
  ) {
    totalRequestsTracked += 1
    const key = `rl:${options.prefix}:${resolveClientKey(req)}`
    const now = Date.now()

    const redis = getRateLimitRedis()
    if (redis) {
      try {
        const count = await redis.incr(key)
        if (count === 1) {
          await redis.pexpire(key, options.windowMs)
        }
        const ttl = await redis.pttl(key)
        const resetAt = now + (ttl > 0 ? ttl : options.windowMs)
        const remaining = Math.max(0, options.max - count)

        res.setHeader("X-RateLimit-Limit", String(options.max))
        res.setHeader("X-RateLimit-Remaining", String(remaining))
        res.setHeader("X-RateLimit-Reset", String(Math.ceil(resetAt / 1000)))

        if (count > options.max) {
          totalRateLimitedCount += 1
          res.setHeader(
            "Retry-After",
            String(Math.max(1, Math.ceil((resetAt - now) / 1000)))
          )
          return res.status(429).json({
            type: "rate_limit_exceeded",
            message: "Muitas requisicoes em sequencia. Aguarde alguns segundos.",
          })
        }
        return next()
      } catch {
        // Fall through to bounded memory limiter
      }
    }

    if (memoryBuckets.size > 5000) {
      for (const [bucketKey, bucket] of memoryBuckets.entries()) {
        if (bucket.resetAt <= now) {
          memoryBuckets.delete(bucketKey)
        }
      }
    }

    const existing = memoryBuckets.get(key)
    const bucket: MemoryBucket =
      existing && existing.resetAt > now
        ? { count: existing.count + 1, resetAt: existing.resetAt }
        : { count: 1, resetAt: now + options.windowMs }

    memoryBuckets.set(key, bucket)
    const remaining = Math.max(0, options.max - bucket.count)

    res.setHeader("X-RateLimit-Limit", String(options.max))
    res.setHeader("X-RateLimit-Remaining", String(remaining))
    res.setHeader("X-RateLimit-Reset", String(Math.ceil(bucket.resetAt / 1000)))

    if (bucket.count > options.max) {
      totalRateLimitedCount += 1
      res.setHeader(
        "Retry-After",
        String(Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)))
      )
      return res.status(429).json({
        type: "rate_limit_exceeded",
        message: "Muitas requisicoes em sequencia. Aguarde alguns segundos.",
      })
    }

    return next()
  }
}

export function originGuardMiddleware(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") {
    return next()
  }

  const originHeader = req.headers.origin
  if (!originHeader) {
    return next()
  }

  const allowedOrigins = getAllowedOrigins()
  const normalizedOrigin = originHeader.trim().replace(/\/$/, "")
  const isLocalOrigin =
    normalizedOrigin.startsWith("http://localhost:") ||
    normalizedOrigin.startsWith("http://127.0.0.1:") ||
    normalizedOrigin.endsWith(".run.app")

  const isExplicitlyAllowed = allowedOrigins.some(
    (allowed) => allowed.replace(/\/$/, "") === normalizedOrigin
  )

  if (!isExplicitlyAllowed && !isLocalOrigin) {
    return res.status(403).json({
      type: "forbidden_origin",
      message: "Origem nao autorizada para esta operacao.",
    })
  }

  return next()
}

export function isHttpsRequest(req: MedusaRequest): boolean {
  const protoHeader = req.headers["x-forwarded-proto"]
  const proto = Array.isArray(protoHeader) ? protoHeader[0] : protoHeader
  return proto === "https" || req.protocol === "https"
}

export function setIframeSafeCookie(
  req: MedusaRequest,
  res: MedusaResponse,
  name: string,
  value: string,
  maxAgeSeconds: number
) {
  const env = getBackendEnv()
  const https = isHttpsRequest(req) || env.NODE_ENV === "production"
  const useNone =
    env.COOKIE_SAME_SITE === "none" ||
    (env.COOKIE_SAME_SITE === "auto" && https)

  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    "Path=/",
    `Max-Age=${maxAgeSeconds}`,
    "HttpOnly",
    useNone ? "SameSite=None" : "SameSite=Lax",
  ]

  if (useNone || https) {
    parts.push("Secure")
    parts.push("Partitioned")
  }

  res.append("Set-Cookie", parts.join("; "))
}

export function readCookie(req: MedusaRequest, name: string): string | undefined {
  const rawCookie = req.headers.cookie
  if (!rawCookie) {
    return undefined
  }
  const pairs = rawCookie.split(";")
  for (const pair of pairs) {
    const idx = pair.indexOf("=")
    if (idx === -1) continue
    const key = pair.slice(0, idx).trim()
    if (key === name) {
      return decodeURIComponent(pair.slice(idx + 1).trim())
    }
  }
  return undefined
}

export function signGuestToken(rawId: string): string {
  const secret = getBackendEnv().COOKIE_SECRET
  const sig = crypto
    .createHmac("sha256", secret)
    .update(rawId)
    .digest("base64url")
  return `${rawId}.${sig}`
}

export function verifyGuestToken(signedToken?: string): string | null {
  if (!signedToken || !signedToken.includes(".")) {
    return null
  }
  const [rawId, sig] = signedToken.split(".")
  if (!rawId || !sig || !/^[a-zA-Z0-9_-]{8,64}$/.test(rawId)) {
    return null
  }
  const expected = crypto
    .createHmac("sha256", getBackendEnv().COOKIE_SECRET)
    .update(rawId)
    .digest("base64url")

  const sigBuf = Buffer.from(sig)
  const expectedBuf = Buffer.from(expected)
  if (sigBuf.length !== expectedBuf.length) {
    return null
  }
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null
  }
  return rawId
}

export function hashGuestToken(rawId: string): string {
  return crypto.createHash("sha256").update(rawId).digest("hex")
}

export const GUEST_WISHLIST_COOKIE = "_mystore_wl_guest"
export const LEGACY_GUEST_WISHLIST_COOKIE = "_myshop_wl_guest"

export function readVerifiedGuestId(req: MedusaRequest): string | null {
  const raw =
    readCookie(req, GUEST_WISHLIST_COOKIE) ||
    readCookie(req, LEGACY_GUEST_WISHLIST_COOKIE)
  return verifyGuestToken(raw)
}

export function createNewGuestId(): string {
  return crypto.randomBytes(18).toString("base64url")
}

export function issueGuestWishlistCookie(
  req: MedusaRequest,
  res: MedusaResponse,
  rawId: string
): void {
  const signed = signGuestToken(rawId)
  setIframeSafeCookie(req, res, GUEST_WISHLIST_COOKIE, signed, 60 * 60 * 24 * 30)
}

export function clearGuestWishlistCookie(
  req: MedusaRequest,
  res: MedusaResponse
): void {
  setIframeSafeCookie(req, res, GUEST_WISHLIST_COOKIE, "", 0)
  setIframeSafeCookie(req, res, LEGACY_GUEST_WISHLIST_COOKIE, "", 0)
}

export function signPreviewToken(
  storeId: string,
  slug: string,
  ttlSeconds = 900
): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds
  const payload = Buffer.from(
    JSON.stringify({ storeId, slug: slug.toLowerCase(), exp })
  ).toString("base64url")
  const sig = crypto
    .createHmac("sha256", getBackendEnv().PREVIEW_SECRET)
    .update(payload)
    .digest("base64url")
  return `${payload}.${sig}`
}

export function verifyPreviewToken(
  token: string | undefined,
  storeId: string,
  slug: string
): boolean {
  if (!token || !token.includes(".")) {
    return false
  }
  const [payload, sig] = token.split(".")
  if (!payload || !sig) {
    return false
  }
  const expectedSig = crypto
    .createHmac("sha256", getBackendEnv().PREVIEW_SECRET)
    .update(payload)
    .digest("base64url")

  const sigBuf = Buffer.from(sig)
  const expectedBuf = Buffer.from(expectedSig)
  if (sigBuf.length !== expectedBuf.length) {
    return false
  }
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return false
  }

  try {
    const decoded = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as { storeId?: string; slug?: string; exp?: number }
    if (!decoded.exp || decoded.exp < Math.floor(Date.now() / 1000)) {
      return false
    }
    return (
      decoded.storeId === storeId &&
      decoded.slug === slug.toLowerCase()
    )
  } catch {
    return false
  }
}

export function normalizeSafeHost(raw?: string): string | undefined {
  if (!raw) return undefined
  const host = raw.split(",")[0].trim().toLowerCase().replace(/:\d+$/, "")
  if (!host || !/^[a-z0-9.-]{1,120}$/.test(host)) {
    return undefined
  }
  return host
}

export function isTrustedHost(
  host: string,
  verifiedDomains: string[] = []
): boolean {
  const trusted = getTrustedHostList()
  if (trusted.includes(host)) {
    return true
  }
  if (host.endsWith(".run.app") || host.endsWith(".mystore.local")) {
    return true
  }
  return verifiedDomains.some((d) => d.toLowerCase() === host)
}

export function getRateLimitStats() {
  return {
    backend: rateLimitRedis && !rateLimitRedisFailed ? "redis" : "memory",
    activeBuckets: memoryBuckets.size,
    totalRequestsTracked,
    totalRateLimitedCount,
  }
}
