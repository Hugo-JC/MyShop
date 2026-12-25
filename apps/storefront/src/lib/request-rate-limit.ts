export type RequestRateLimitOptions = {
  scope: string
  max: number
  windowMs: number
}

export type RequestRateLimitResult = {
  allowed: boolean
  limit: number
  remaining: number
  resetAt: number
  retryAfterSeconds: number
}

const MAX_BUCKETS = 10_000
const buckets = new Map<string, { count: number; resetAt: number }>()

export function getRequestClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")
  const first = forwarded?.split(",")[0]?.trim()
  if (first) return first
  return (
    request.headers.get("x-real-ip")?.trim() ||
    request.headers.get("cf-connecting-ip")?.trim() ||
    "unknown"
  )
}

/**
 * Fixed-window, in-memory rate limiter for storefront API routes. Limits are
 * per instance; the backend keeps its own shared limits for commerce writes.
 */
export function checkRequestRateLimit(
  request: Request,
  options: RequestRateLimitOptions,
  now = Date.now()
): RequestRateLimitResult {
  if (buckets.size >= MAX_BUCKETS) {
    for (const [key, bucket] of buckets.entries()) {
      if (bucket.resetAt <= now) buckets.delete(key)
    }
  }

  const key = `${options.scope}:${getRequestClientIp(request)}`
  const existing = buckets.get(key)
  const bucket =
    existing && existing.resetAt > now
      ? { count: existing.count + 1, resetAt: existing.resetAt }
      : { count: 1, resetAt: now + options.windowMs }
  buckets.set(key, bucket)

  return {
    allowed: bucket.count <= options.max,
    limit: options.max,
    remaining: Math.max(0, options.max - bucket.count),
    resetAt: bucket.resetAt,
    retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
  }
}

export function resetRequestRateLimits(): void {
  buckets.clear()
}
