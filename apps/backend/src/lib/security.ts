import crypto from "crypto"
import { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import helmet from "helmet"
import Redis from "ioredis"
import { getAllowedOrigins, getBackendEnv, getTrustedHostList } from "./env"
import {
  getSharedRedisClient,
  isSharedRedisHealthy,
  tripSharedRedisCooldown,
} from "./redis-pool"

type MemoryBucket = {
  count: number
  resetAt: number
}

const MAX_MEMORY_BUCKETS = 5000
const memoryBuckets = new Map<string, MemoryBucket>()
let totalRateLimitedCount = 0
let totalRequestsTracked = 0

export function getRateLimitRedis(): Redis | null {
  return getSharedRedisClient()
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

const apiHelmetMiddleware = helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: "cross-origin" },
  referrerPolicy: { policy: "strict-origin-when-cross-origin" },
  frameguard: { action: "deny" },
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
  },
})

/**
 * Tighter headers for JSON API endpoints that never render HTML documents
 * inside a browser frame or execute scripts.
 */
export function apiSecurityHeadersMiddleware(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'none'; frame-ancestors 'none'"
  )
  res.setHeader("X-Content-Type-Options", "nosniff")
  res.setHeader(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()"
  )
  return apiHelmetMiddleware(
    req as unknown as Parameters<typeof apiHelmetMiddleware>[0],
    res as unknown as Parameters<typeof apiHelmetMiddleware>[1],
    next as unknown as Parameters<typeof apiHelmetMiddleware>[2]
  )
}

export function isTrustedSsrRequest(req: MedusaRequest): boolean {
  const header = req.headers["x-mystore-ssr-auth"]
  const token = Array.isArray(header) ? header[0] : header
  if (!token || typeof token !== "string") {
    return false
  }
  const secret = getBackendEnv().MYSHOP_SSR_SECRET
  if (!secret) {
    return false
  }
  const tokenBuf = Buffer.from(token.trim())
  const secretBuf = Buffer.from(secret)
  if (tokenBuf.length !== secretBuf.length) {
    return false
  }
  return crypto.timingSafeEqual(tokenBuf, secretBuf)
}

const SAFE_IP_CHARS = /^[0-9a-fA-F.:]+$/

function sanitizeIpCandidate(raw?: string): string | null {
  if (!raw) return null
  const trimmed = raw.trim()
  if (!trimmed || trimmed.length > 64 || !SAFE_IP_CHARS.test(trimmed)) {
    return null
  }
  return trimmed
}

export function resolveSafeClientIp(req: MedusaRequest): string {
  const forwarded = req.headers["x-forwarded-for"]
  const rawForwarded = Array.isArray(forwarded)
    ? forwarded[forwarded.length - 1]
    : typeof forwarded === "string"
      ? forwarded
      : ""
  const forwardedParts = rawForwarded
    .split(",")
    .map((p) => sanitizeIpCandidate(p))
    .filter((p): p is string => Boolean(p))
  if (forwardedParts.length > 0) {
    return forwardedParts[forwardedParts.length - 1]
  }
  return sanitizeIpCandidate(req.ip) || "unknown"
}

function resolveClientKey(req: MedusaRequest): string {
  const ssrClientIpHeader = req.headers["x-mystore-client-ip"]
  const ssrClientIp = Array.isArray(ssrClientIpHeader)
    ? ssrClientIpHeader[0]
    : typeof ssrClientIpHeader === "string"
      ? ssrClientIpHeader.split(",")[0].trim()
      : ""

  if (ssrClientIp && isTrustedSsrRequest(req)) {
    return `visitor:${ssrClientIp}`
  }

  const ip = resolveSafeClientIp(req)
  const actor = (req as { auth_context?: { actor_id?: string } }).auth_context
    ?.actor_id
  return actor ? `actor:${actor}:ip:${ip}` : `ip:${ip}`
}

function evictMemoryBucketsIfNeeded(now: number): void {
  if (memoryBuckets.size < MAX_MEMORY_BUCKETS) {
    return
  }
  for (const [bucketKey, bucket] of memoryBuckets.entries()) {
    if (bucket.resetAt <= now) {
      memoryBuckets.delete(bucketKey)
    }
  }
  // Enforce hard upper bound even if all entries are still unexpired
  while (memoryBuckets.size >= MAX_MEMORY_BUCKETS) {
    const oldestKey = memoryBuckets.keys().next().value
    if (!oldestKey) break
    memoryBuckets.delete(oldestKey)
  }
}

export function createRateLimiterMiddleware(options: {
  prefix: string
  max: number
  windowMs: number
  bypassIfTrustedSsr?: boolean
}) {
  return async function rateLimiterMiddleware(
    req: MedusaRequest,
    res: MedusaResponse,
    next: MedusaNextFunction
  ) {
    if (options.bypassIfTrustedSsr && isTrustedSsrRequest(req)) {
      return next()
    }

    totalRequestsTracked += 1
    const key = `ms:v1:rl:${options.prefix}:${resolveClientKey(req)}`
    const now = Date.now()

    const redis = getRateLimitRedis()
    if (redis) {
      try {
        // Initialize key with TTL atomically via SET NX PX before INCR so a
        // transient failure never leaves a permanent rate-limit lock without TTL
        // (and requires zero Lua scripting support).
        const pipe = redis.pipeline()
        pipe.set(key, "0", "PX", options.windowMs, "NX")
        pipe.incr(key)
        pipe.pttl(key)
        const results = await pipe.exec()
        const count = Number(results?.[1]?.[1] ?? 1)
        let ttl = Number(results?.[2]?.[1] ?? -1)
        if (ttl === -1) {
          // Heal legacy keys created without an expiration.
          await redis.pexpire(key, options.windowMs).catch(() => {
            tripSharedRedisCooldown()
          })
          ttl = options.windowMs
        } else if (ttl < 0) {
          ttl = options.windowMs
        }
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
        tripSharedRedisCooldown()
      }
    }

    const existing = memoryBuckets.get(key)
    if (existing) {
      memoryBuckets.delete(key)
    } else {
      evictMemoryBucketsIfNeeded(now)
    }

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

export function isOriginAllowed(originHeader: string): boolean {
  let parsed: URL
  try {
    parsed = new URL(originHeader.trim())
  } catch {
    return false
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return false
  }

  const isProduction = getBackendEnv().NODE_ENV === "production"
  const hostname = parsed.hostname.toLowerCase()
  const isLocalHost =
    !isProduction &&
    parsed.protocol === "http:" &&
    (hostname === "localhost" || hostname === "127.0.0.1")
  const isCloudRunOrigin =
    !isProduction &&
    parsed.protocol === "https:" &&
    hostname.endsWith(".run.app") &&
    hostname !== "run.app"

  if (isLocalHost || isCloudRunOrigin) {
    return true
  }

  const normalizedOrigin = parsed.origin.toLowerCase()
  const allowedOrigins = getAllowedOrigins()
  return allowedOrigins.some((allowed) => {
    try {
      return new URL(allowed).origin.toLowerCase() === normalizedOrigin
    } catch {
      return allowed.replace(/\/$/, "").toLowerCase() === normalizedOrigin
    }
  })
}

export function originGuardMiddleware(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") {
    return next()
  }

  const rawOrigin = req.headers.origin
  const originHeader = Array.isArray(rawOrigin) ? rawOrigin[0] : rawOrigin
  if (originHeader && originHeader.trim()) {
    if (!isOriginAllowed(originHeader)) {
      return res.status(403).json({
        type: "forbidden_origin",
        message: "Origem nao autorizada para esta operacao.",
      })
    }
    return next()
  }

  const rawFetchSite = req.headers["sec-fetch-site"]
  const fetchSite = (
    Array.isArray(rawFetchSite) ? rawFetchSite[0] : rawFetchSite || ""
  )
    .trim()
    .toLowerCase()
  if (fetchSite === "cross-site") {
    return res.status(403).json({
      type: "forbidden_origin",
      message: "Origem nao autorizada para esta operacao.",
    })
  }

  const hasCookie = Boolean(req.headers.cookie)
  const hasBearer = Boolean(req.headers.authorization)
  if (hasCookie && !hasBearer && !isTrustedSsrRequest(req)) {
    const rawReferer = req.headers.referer
    const referer = Array.isArray(rawReferer) ? rawReferer[0] : rawReferer
    if (referer && referer.trim()) {
      let refererOrigin: string | null = null
      try {
        refererOrigin = new URL(referer.trim()).origin
      } catch {
        refererOrigin = null
      }
      if (!refererOrigin || !isOriginAllowed(refererOrigin)) {
        return res.status(403).json({
          type: "forbidden_origin",
          message: "Origem nao autorizada para esta operacao.",
        })
      }
    }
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
      try {
        return decodeURIComponent(pair.slice(idx + 1).trim())
      } catch {
        return undefined
      }
    }
  }
  return undefined
}

function splitSignedToken(token?: string): [string, string] | null {
  if (!token) {
    return null
  }
  const dotIdx = token.indexOf(".")
  if (dotIdx <= 0 || token.indexOf(".", dotIdx + 1) !== -1) {
    return null
  }
  const payload = token.slice(0, dotIdx)
  const sig = token.slice(dotIdx + 1)
  if (!payload || !sig) {
    return null
  }
  return [payload, sig]
}

export function signGuestToken(rawId: string, storeId?: string | null): string {
  const secret = getBackendEnv().COOKIE_SECRET
  const normalizedStore = storeId?.trim() || ""
  const message = normalizedStore ? `${normalizedStore}:${rawId}` : rawId
  const sig = crypto
    .createHmac("sha256", secret)
    .update(message)
    .digest("base64url")
  return normalizedStore ? `${rawId}.${normalizedStore}.${sig}` : `${rawId}.${sig}`
}

export function verifyGuestToken(
  signedToken?: string,
  expectedStoreId?: string | null
): string | null {
  if (!signedToken) {
    return null
  }
  const segments = signedToken.split(".")
  let rawId: string
  let tokenStoreId = ""
  let sig: string

  if (segments.length === 2) {
    ;[rawId, sig] = segments
  } else if (segments.length === 3) {
    ;[rawId, tokenStoreId, sig] = segments
  } else {
    return null
  }

  if (!rawId || !sig || !/^[a-zA-Z0-9_-]{8,64}$/.test(rawId)) {
    return null
  }

  if (expectedStoreId && tokenStoreId && tokenStoreId !== expectedStoreId) {
    return null
  }
  if (expectedStoreId && !tokenStoreId) {
    return null
  }

  const message = tokenStoreId ? `${tokenStoreId}:${rawId}` : rawId
  const expected = crypto
    .createHmac("sha256", getBackendEnv().COOKIE_SECRET)
    .update(message)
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

export function getTenantGuestWishlistCookieName(storeSlug?: string | null): string {
  const clean = storeSlug?.trim().toLowerCase()
  return clean ? `_myshop_wl_guest_${clean}` : GUEST_WISHLIST_COOKIE
}

export function readVerifiedGuestId(
  req: MedusaRequest,
  expectedStoreId?: string | null,
  storeSlug?: string | null
): string | null {
  if (storeSlug) {
    const scopedName = getTenantGuestWishlistCookieName(storeSlug)
    const scopedRaw = readCookie(req, scopedName)
    return verifyGuestToken(scopedRaw, expectedStoreId)
  }

  const raw =
    readCookie(req, GUEST_WISHLIST_COOKIE) ||
    readCookie(req, LEGACY_GUEST_WISHLIST_COOKIE)
  return verifyGuestToken(raw, expectedStoreId)
}

export function createNewGuestId(): string {
  return crypto.randomBytes(18).toString("base64url")
}

export function issueGuestWishlistCookie(
  req: MedusaRequest,
  res: MedusaResponse,
  rawId: string,
  storeId?: string | null,
  storeSlug?: string | null
): void {
  const signed = signGuestToken(rawId, storeId)
  const cookieName = getTenantGuestWishlistCookieName(storeSlug)
  setIframeSafeCookie(req, res, cookieName, signed, 60 * 60 * 24 * 30)
}

export function clearGuestWishlistCookie(
  req: MedusaRequest,
  res: MedusaResponse,
  storeSlug?: string | null
): void {
  if (storeSlug) {
    setIframeSafeCookie(req, res, getTenantGuestWishlistCookieName(storeSlug), "", 0)
  }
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
  const parts = splitSignedToken(token)
  if (!parts) {
    return false
  }
  const [payload, sig] = parts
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
  if (!host || !/^[a-z0-9.-]{1,120}$/.test(host) || host.startsWith(".")) {
    return undefined
  }
  return host
}

export function isTrustedHost(
  host: string,
  verifiedDomains: string[] = []
): boolean {
  const normalized = normalizeSafeHost(host)
  if (!normalized) {
    return false
  }
  const trusted = getTrustedHostList()
  if (trusted.includes(normalized)) {
    return true
  }
  const isProduction = getBackendEnv().NODE_ENV === "production"
  if (
    !isProduction &&
    ((normalized.endsWith(".run.app") && normalized !== "run.app") ||
      (normalized.endsWith(".mystore.local") && normalized !== "mystore.local") ||
      (normalized.endsWith(".mindshop.local") && normalized !== "mindshop.local"))
  ) {
    return true
  }
  return verifiedDomains.some((d) => d.toLowerCase() === normalized)
}

export function getRateLimitStats() {
  return {
    backend: isSharedRedisHealthy() ? "redis" : "memory",
    activeBuckets: memoryBuckets.size,
    totalRequestsTracked,
    totalRateLimitedCount,
  }
}
