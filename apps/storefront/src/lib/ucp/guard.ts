import { checkRequestRateLimit } from "@lib/request-rate-limit"
import { ucpError, type CapabilityName, type UcpResult } from "./ucp"

export const UCP_RATE_LIMITS = {
  catalog: { max: 120, windowMs: 60_000 },
  cart: { max: 60, windowMs: 60_000 },
  checkout: { max: 60, windowMs: 60_000 },
} as const

export type UcpRateLimitScope = keyof typeof UCP_RATE_LIMITS

export function enforceUcpRateLimit(
  request: Request,
  scope: UcpRateLimitScope,
  capability: CapabilityName
): UcpResult | null {
  const limits = UCP_RATE_LIMITS[scope]
  const result = checkRequestRateLimit(request, {
    scope: `ucp:${scope}`,
    ...limits,
  })
  if (result.allowed) return null

  return {
    ...ucpError(
      capability,
      429,
      "rate_limited",
      "Too many requests. Please retry shortly."
    ),
    headers: {
      "Retry-After": String(result.retryAfterSeconds),
      "X-RateLimit-Limit": String(result.limit),
      "X-RateLimit-Remaining": "0",
      "X-RateLimit-Reset": String(Math.ceil(result.resetAt / 1000)),
    },
  }
}
