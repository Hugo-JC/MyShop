import { createHmac } from "node:crypto"
import assert from "node:assert/strict"
import test from "node:test"
import {
  verifyHmacSha256Signature,
  verifyTimestampedPayloadSignature,
  signTimestampedPayload,
} from "../crypto-signatures"
import { getIntegrationsSummary } from "../integrations-status"
import {
  escapeNotificationHtml,
  formatWhatsAppRecipient,
  renderOrderEmailTemplate,
  renderWhatsAppOrderText,
} from "../notifications"
import { buildWhatsAppDeepLink, normalizeAngolaPhone } from "../phone"
import { PRICE_CURRENCIES } from "../../search/helpers/currencies"

test("normalizeAngolaPhone accepts local and +244 formats and rejects invalid numbers", () => {
  const local = normalizeAngolaPhone("923 456 789")
  assert.equal(local.local9, "923456789")
  assert.equal(local.e164, "+244923456789")
  assert.equal(local.compact, "244923456789")
  assert.equal(local.masked, "923 *** 789")

  const intl = normalizeAngolaPhone("+244 912-345-678")
  assert.equal(intl.local9, "912345678")

  assert.throws(() => normalizeAngolaPhone("812345678"))
  assert.throws(() => normalizeAngolaPhone("92345"))
})

test("buildWhatsAppDeepLink constructs strict wa.me URLs and rejects invalid phones", () => {
  const link = buildWhatsAppDeepLink("923 456 789", "Olá! Quero comprar.")
  assert.equal(
    link,
    "https://wa.me/244923456789?text=Ol%C3%A1!%20Quero%20comprar."
  )
  assert.equal(buildWhatsAppDeepLink("abc", "hello"), null)
})

test("verifyHmacSha256Signature and timestamped verification protect webhooks", () => {
  const secret = "myshop-test-webhook-secret-123"
  const rawBody = JSON.stringify({ id: "ord_1", status: "placed", total: 15000 })
  const signature = createHmac("sha256", secret).update(rawBody).digest("hex")

  assert.equal(verifyHmacSha256Signature(rawBody, signature, secret).valid, true)
  assert.equal(
    verifyHmacSha256Signature(rawBody, `sha256=${signature}`, secret).valid,
    true
  )
  assert.equal(
    verifyHmacSha256Signature(rawBody, "deadbeef".repeat(8), secret).valid,
    false
  )
  assert.equal(verifyHmacSha256Signature(rawBody, signature, undefined).valid, false)

  const signed = signTimestampedPayload(rawBody, secret, 1_700_000_000)
  assert.equal(
    verifyTimestampedPayloadSignature({
      rawBody,
      signatureHeader: signed.signature,
      timestampHeader: String(signed.timestamp),
      secret,
      nowUnixSeconds: 1_700_000_100,
      maxSkewSeconds: 300,
    }).valid,
    true
  )
  assert.equal(
    verifyTimestampedPayloadSignature({
      rawBody,
      signatureHeader: signed.signature,
      timestampHeader: String(signed.timestamp),
      secret,
      nowUnixSeconds: 1_700_000_999,
      maxSkewSeconds: 300,
    }).reason,
    "timestamp_expired"
  )
})

test("notifications escape HTML XSS payloads and format WhatsApp Angola recipients", () => {
  assert.equal(formatWhatsAppRecipient("923 111 222"), "244923111222")
  assert.equal(
    escapeNotificationHtml('<script>alert("x")</script>'),
    "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;"
  )

  const email = renderOrderEmailTemplate("merchant-new-order", {
    displayId: 42,
    storeName: '<Loja & "Moda">',
    customerName: "Ana <script>",
    totalAmount: 18500,
    currencyCode: "aoa",
  })

  assert.ok(!email.html.includes("<script>"))
  assert.ok(email.html.includes("Novo pedido"))
  assert.ok(!email.html.includes("AppyPay"))

  const waText = renderWhatsAppOrderText("order-confirmation", {
    displayId: 42,
    storeName: "CapShop",
    customerName: "Ana",
    totalAmount: 18500,
    currencyCode: "aoa",
  })
  assert.ok(waText.includes("#42"))
  assert.ok(waText.includes("Kz"))
})

test("getIntegrationsSummary omits removed AppyPay and never leaks secret values", () => {
  assert.ok(PRICE_CURRENCIES.includes("aoa"))

  const summary = getIntegrationsSummary({
    WHATSAPP_ACCESS_TOKEN: "wa_secret_never_leak",
    WHATSAPP_PHONE_NUMBER_ID: "123456789",
    RESEND_API_KEY: "re_secret_never_leak",
    RESEND_FROM_EMAIL: "pedidos@myshop.ao",
  })

  const serialized = JSON.stringify(summary)
  assert.equal(serialized.includes("wa_secret_never_leak"), false)
  assert.equal(serialized.includes("re_secret_never_leak"), false)
  assert.equal(serialized.toLowerCase().includes("appypay"), false)
  assert.equal(summary.items.find((i) => i.id === "resend")?.configured, true)
  assert.equal(summary.items.find((i) => i.id === "whatsapp")?.configured, true)
})
