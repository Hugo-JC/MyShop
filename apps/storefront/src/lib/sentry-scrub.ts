import type { ErrorEvent } from "@sentry/nextjs"

const SENSITIVE_KEY_PATTERN =
  /^(authorization|cookie|set-cookie|x-mystore-ssr-auth|x-publishable-api-key|x-api-key|password|secret|token|access_token|refresh_token|client_secret|api_key)$/i

export function parseSampleRate(
  rawValue: string | undefined,
  fallback: number
): number {
  if (!rawValue?.trim()) return fallback
  const parsed = Number(rawValue.trim())
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1) {
    return fallback
  }
  return parsed
}

function scrubRecord(input: unknown, depth = 0): unknown {
  if (depth > 4 || input === null || typeof input !== "object") {
    return input
  }
  if (Array.isArray(input)) {
    return input.map((item) => scrubRecord(item, depth + 1))
  }
  const output: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      output[key] = "[Filtered]"
    } else {
      output[key] = scrubRecord(value, depth + 1)
    }
  }
  return output
}

export function scrubSentryEvent(event: ErrorEvent): ErrorEvent {
  if (event.request) {
    if (event.request.headers) {
      event.request.headers = scrubRecord(event.request.headers) as Record<
        string,
        string
      >
    }
    if (event.request.cookies) {
      event.request.cookies = { redacted: "[Filtered]" }
    }
  }
  if (event.extra) {
    event.extra = scrubRecord(event.extra) as Record<string, unknown>
  }
  if (event.contexts) {
    event.contexts = scrubRecord(event.contexts) as typeof event.contexts
  }
  return event
}
