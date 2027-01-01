import { createHmac, timingSafeEqual } from "node:crypto"

export type SignatureVerificationResult = {
  valid: boolean
  reason?:
    | "missing_secret"
    | "missing_signature"
    | "invalid_format"
    | "mismatch"
    | "timestamp_invalid"
    | "timestamp_expired"
}

const SHA256_HEX_PATTERN = /^[a-f0-9]{64}$/

/**
 * Computes an HMAC-SHA256 hex digest for a raw payload string or buffer.
 */
export function computeHmacSha256Hex(
  rawBody: string | Buffer,
  secret: string
): string {
  const payload = typeof rawBody === "string" ? rawBody : rawBody.toString("utf8")
  return createHmac("sha256", secret).update(payload).digest("hex")
}

/**
 * Compares two UTF-8 strings in constant time when lengths match.
 */
export function safeTimingEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8")
  const bufB = Buffer.from(b, "utf8")
  if (bufA.length !== bufB.length) {
    return false
  }
  return timingSafeEqual(bufA, bufB)
}

/**
 * Verifies an HMAC-SHA256 webhook/request signature in constant time.
 * Accepts optional `sha256=` prefix and enforces strict 64-char hex format.
 */
export function verifyHmacSha256Signature(
  rawBody: string | Buffer,
  signatureHeader: string | undefined | null,
  secret: string | undefined | null
): SignatureVerificationResult {
  if (!secret || secret.trim().length < 8) {
    return { valid: false, reason: "missing_secret" }
  }
  if (!signatureHeader || typeof signatureHeader !== "string") {
    return { valid: false, reason: "missing_signature" }
  }

  const cleaned = signatureHeader
    .trim()
    .replace(/^sha256=/i, "")
    .toLowerCase()

  if (!SHA256_HEX_PATTERN.test(cleaned)) {
    return { valid: false, reason: "invalid_format" }
  }

  const expectedHex = computeHmacSha256Hex(rawBody, secret)
  const actualBuf = Buffer.from(cleaned, "hex")
  const expectedBuf = Buffer.from(expectedHex, "hex")

  if (actualBuf.length !== expectedBuf.length) {
    return { valid: false, reason: "mismatch" }
  }

  if (!timingSafeEqual(actualBuf, expectedBuf)) {
    return { valid: false, reason: "mismatch" }
  }

  return { valid: true }
}

/**
 * Signs a timestamped webhook payload (`<timestamp>.<rawBody>`) to prevent replay attacks.
 */
export function signTimestampedPayload(
  rawBody: string | Buffer,
  secret: string,
  timestampUnixSeconds = Math.floor(Date.now() / 1000)
): { timestamp: number; signature: string } {
  const body = typeof rawBody === "string" ? rawBody : rawBody.toString("utf8")
  const message = `${timestampUnixSeconds}.${body}`
  return {
    timestamp: timestampUnixSeconds,
    signature: `sha256=${computeHmacSha256Hex(message, secret)}`,
  }
}

/**
 * Verifies a timestamped HMAC-SHA256 signature and rejects stale/replayed requests.
 */
export function verifyTimestampedPayloadSignature(input: {
  rawBody: string | Buffer
  signatureHeader?: string | null
  timestampHeader?: string | null
  secret?: string | null
  maxSkewSeconds?: number
  nowUnixSeconds?: number
}): SignatureVerificationResult {
  const maxSkew = Math.max(30, Math.min(3600, input.maxSkewSeconds ?? 300))
  const now = input.nowUnixSeconds ?? Math.floor(Date.now() / 1000)

  const parsedTs = Number(String(input.timestampHeader ?? "").trim())
  if (!Number.isFinite(parsedTs) || !Number.isInteger(parsedTs) || parsedTs <= 0) {
    return { valid: false, reason: "timestamp_invalid" }
  }

  if (Math.abs(now - parsedTs) > maxSkew) {
    return { valid: false, reason: "timestamp_expired" }
  }

  const body =
    typeof input.rawBody === "string"
      ? input.rawBody
      : input.rawBody.toString("utf8")
  const message = `${parsedTs}.${body}`

  return verifyHmacSha256Signature(message, input.signatureHeader, input.secret)
}
