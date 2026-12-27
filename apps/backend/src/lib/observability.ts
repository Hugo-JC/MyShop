import { getBackendEnv } from "./env"

export type ParsedSentryDsn = {
  dsn: string
  publicKey: string
  host: string
  port: string
  pathPrefix: string
  projectId: string
  envelopeUrl: string
}

export type BackendErrorContext = {
  area?: string
  route?: string
  method?: string
  storeId?: string
  requestId?: string
  tags?: Record<string, string>
  extra?: Record<string, unknown>
}

const SENTRY_REQUEST_TIMEOUT_MS = 3500
const MAX_SCRUB_DEPTH = 6
const REDACTED_VALUE = "[REDACTED]"

const SENSITIVE_KEY_PATTERN =
  /(authorization|proxy-authorization|cookie|set-cookie|password|passwd|secret|token|api[-_]?key|publishable[-_]?key|master[-_]?key|private[-_]?key|access[-_]?key|client[-_]?secret|signature|x-mystore-ssr-auth|dsn|credential)/i

const SECRET_STRING_PATTERNS: RegExp[] = [
  /Bearer\s+[A-Za-z0-9._~+/=-]+/gi,
  /Basic\s+[A-Za-z0-9+/=]+/gi,
  /(sk|pk)_(live|test)_[A-Za-z0-9_-]+/g,
  /([?&](?:token|secret|key|api_key|apikey|password|signature|sig|access_token)=)[^&\s#]+/gi,
]

function isPrivateOrDisallowedSentryHost(hostname: string): boolean {
  const lower = hostname.toLowerCase()
  if (
    lower === "localhost" ||
    lower === "127.0.0.1" ||
    lower === "::1" ||
    lower === "[::1]" ||
    lower === "0.0.0.0" ||
    lower.endsWith(".local") ||
    lower.endsWith(".internal")
  ) {
    return true
  }
  if (/^10\./.test(lower) || /^192\.168\./.test(lower) || /^169\.254\./.test(lower)) {
    return true
  }
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(lower)) {
    return true
  }
  return false
}

export function parseSentryDsn(rawDsn?: string | null): ParsedSentryDsn | null {
  const trimmed = rawDsn?.trim()
  if (!trimmed) {
    return null
  }

  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    return null
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return null
  }

  const publicKey = parsed.username?.trim()
  if (!publicKey || parsed.password) {
    return null
  }

  if (!parsed.hostname || isPrivateOrDisallowedSentryHost(parsed.hostname)) {
    return null
  }

  const segments = parsed.pathname.split("/").filter(Boolean)
  if (segments.length === 0) {
    return null
  }

  const projectId = segments[segments.length - 1]
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(projectId)) {
    return null
  }

  const prefixSegments = segments.slice(0, -1)
  const pathPrefix = prefixSegments.length > 0 ? `/${prefixSegments.join("/")}` : ""
  const port = parsed.port ? `:${parsed.port}` : ""
  const envelopeUrl = `${parsed.protocol}//${parsed.hostname}${port}${pathPrefix}/api/${projectId}/envelope/`

  return {
    dsn: trimmed,
    publicKey,
    host: parsed.hostname,
    port: parsed.port,
    pathPrefix,
    projectId,
    envelopeUrl,
  }
}

export function redactSensitiveString(value: string): string {
  let sanitized = value
  for (const pattern of SECRET_STRING_PATTERNS) {
    sanitized = sanitized.replace(pattern, (match, prefix?: string) => {
      if (match.toLowerCase().startsWith("bearer ")) {
        return `Bearer ${REDACTED_VALUE}`
      }
      if (match.toLowerCase().startsWith("basic ")) {
        return `Basic ${REDACTED_VALUE}`
      }
      if (typeof prefix === "string" && prefix.includes("=")) {
        return `${prefix}${REDACTED_VALUE}`
      }
      return REDACTED_VALUE
    })
  }
  return sanitized
}

export function scrubSensitiveEventData<T>(value: T, depth = 0): T {
  if (depth > MAX_SCRUB_DEPTH || value === null || value === undefined) {
    return value
  }

  if (typeof value === "string") {
    return redactSensitiveString(value) as unknown as T
  }

  if (typeof value !== "object") {
    return value
  }

  if (Array.isArray(value)) {
    return value.map((item) =>
      scrubSensitiveEventData(item, depth + 1)
    ) as unknown as T
  }

  if (value instanceof Error) {
    return {
      name: value.name,
      message: redactSensitiveString(value.message),
      stack: value.stack ? redactSensitiveString(value.stack) : undefined,
    } as unknown as T
  }

  const output: Record<string, unknown> = {}
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      output[key] = REDACTED_VALUE
    } else {
      output[key] = scrubSensitiveEventData(entry, depth + 1)
    }
  }
  return output as T
}

function generateEventId(): string {
  return Array.from({ length: 32 }, () =>
    Math.floor(Math.random() * 16).toString(16)
  ).join("")
}

export function buildSentryEnvelope(
  error: unknown,
  parsedDsn: ParsedSentryDsn,
  context: BackendErrorContext = {},
  environment = "production"
): string {
  const errObj =
    error instanceof Error
      ? error
      : new Error(typeof error === "string" ? error : "Unknown backend error")
  const eventId = generateEventId()
  const sentAt = new Date().toISOString()

  const tags: Record<string, string> = {
    service: "myshop-backend",
    ...(context.area ? { area: context.area } : {}),
    ...(context.storeId ? { store_id: context.storeId } : {}),
    ...(context.requestId ? { request_id: context.requestId } : {}),
    ...(context.tags ? scrubSensitiveEventData(context.tags) : {}),
  }

  const extra = scrubSensitiveEventData({
    ...(context.route ? { route: context.route } : {}),
    ...(context.method ? { method: context.method } : {}),
    ...(context.extra ?? {}),
  })

  const eventPayload = {
    event_id: eventId,
    timestamp: Math.floor(Date.now() / 1000),
    platform: "node",
    level: "error",
    environment,
    server_name: "myshop-backend",
    exception: {
      values: [
        {
          type: errObj.name || "Error",
          value: redactSensitiveString(errObj.message || "Unexpected error"),
        },
      ],
    },
    tags,
    extra,
  }

  const envelopeHeader = {
    event_id: eventId,
    dsn: parsedDsn.dsn,
    sent_at: sentAt,
  }
  const itemHeader = {
    type: "event",
    content_type: "application/json",
  }

  return `${JSON.stringify(envelopeHeader)}\n${JSON.stringify(itemHeader)}\n${JSON.stringify(eventPayload)}`
}

export async function captureBackendException(
  error: unknown,
  context: BackendErrorContext = {}
): Promise<{ sent: boolean; reason?: string }> {
  const env = getBackendEnv()
  const parsedDsn = parseSentryDsn(env.SENTRY_DSN)
  if (!parsedDsn) {
    return { sent: false, reason: "sentry_not_configured" }
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), SENTRY_REQUEST_TIMEOUT_MS)

  try {
    const body = buildSentryEnvelope(
      error,
      parsedDsn,
      context,
      env.SENTRY_ENVIRONMENT || env.NODE_ENV
    )
    const response = await fetch(parsedDsn.envelopeUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-sentry-envelope",
        "X-Sentry-Auth": `Sentry sentry_version=7, sentry_client=myshop-backend/1.0, sentry_key=${parsedDsn.publicKey}`,
      },
      body,
      signal: controller.signal,
    })

    if (!response.ok) {
      return { sent: false, reason: `sentry_http_${response.status}` }
    }
    return { sent: true }
  } catch {
    return { sent: false, reason: "sentry_network_error" }
  } finally {
    clearTimeout(timer)
  }
}
