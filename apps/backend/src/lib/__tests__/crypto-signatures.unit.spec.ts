import assert from "node:assert/strict"
import test from "node:test"
import {
  computeHmacSha256Hex,
  safeTimingEqualString,
  signTimestampedPayload,
  verifyHmacSha256Signature,
  verifyTimestampedPayloadSignature,
} from "../crypto-signatures"

test("HMAC-SHA256 signing and timing-safe verification accept valid signatures and reject tampering", () => {
  const secret = "test-webhook-secret-value"
  const payload = JSON.stringify({ event: "order.placed", id: "ord_1" })
  const sig = computeHmacSha256Hex(payload, secret)

  assert.equal(verifyHmacSha256Signature(payload, sig, secret).valid, true)
  assert.equal(
    verifyHmacSha256Signature(payload, `sha256=${sig}`, secret).valid,
    true
  )
  assert.equal(
    verifyHmacSha256Signature(payload + " ", sig, secret).valid,
    false
  )
  assert.equal(
    verifyHmacSha256Signature(payload, "deadbeef", secret).reason,
    "invalid_format"
  )
  assert.equal(safeTimingEqualString("abc", "abc"), true)
  assert.equal(safeTimingEqualString("abc", "abd"), false)
  assert.equal(safeTimingEqualString("abc", "ab"), false)
})

test("Timestamped payload signatures enforce replay window", () => {
  const secret = "ts-secret-key"
  const payload = '{"ok":true}'
  const nowSec = Math.floor(Date.now() / 1000)

  const signed = signTimestampedPayload(payload, secret, nowSec)
  assert.equal(
    verifyTimestampedPayloadSignature({
      rawBody: payload,
      secret,
      timestampHeader: String(signed.timestamp),
      signatureHeader: signed.signature,
      nowUnixSeconds: nowSec + 30,
    }).valid,
    true
  )

  assert.equal(
    verifyTimestampedPayloadSignature({
      rawBody: payload,
      secret,
      timestampHeader: String(signed.timestamp),
      signatureHeader: signed.signature,
      nowUnixSeconds: nowSec + 600,
    }).reason,
    "timestamp_expired"
  )
})
