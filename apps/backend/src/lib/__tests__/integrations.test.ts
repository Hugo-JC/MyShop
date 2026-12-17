import { createHmac } from "node:crypto"
import assert from "node:assert/strict"
import test from "node:test"
import {
  buildAppyPayGpoPayload,
  buildAppyPayReferencePayload,
  mapAppyPayStatusToMedusa,
  normalizeAngolaPhone,
  verifyAppyPayWebhookSignature,
} from "../appypay"
import { getIntegrationsSummary } from "../integrations-status"
import {
  escapeNotificationHtml,
  formatWhatsAppRecipient,
  renderOrderEmailTemplate,
  renderWhatsAppOrderText,
} from "../notifications"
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

test("buildAppyPayGpoPayload and buildAppyPayReferencePayload enforce AOA rounding and fields", () => {
  const gpo = buildAppyPayGpoPayload({
    amount: 24999.6,
    currencyCode: "aoa",
    sessionId: "paysess_abc123",
    phoneNumber: "+244 923 456 789",
  })
  assert.equal(gpo.amount, 25000)
  assert.equal(gpo.currency, "AOA")
  assert.deepEqual(gpo.paymentInfo, { phoneNumber: "923456789" })

  const ref = buildAppyPayReferencePayload({
    amount: 15000,
    currencyCode: "AOA",
    sessionId: "paysess_ref01",
    expiresInHours: 48,
  })
  assert.equal(ref.amount, 15000)
  assert.equal(ref.currency, "AOA")
  assert.equal(typeof (ref.options as { expirationDate?: string }).expirationDate, "string")
})

test("verifyAppyPayWebhookSignature validates HMAC-SHA256 in constant time", () => {
  const secret = "appypay-test-webhook-secret"
  const rawBody = JSON.stringify({ id: "chg_1", status: "Success", amount: 15000 })
  const signature = createHmac("sha256", secret).update(rawBody).digest("hex")

  assert.equal(verifyAppyPayWebhookSignature(rawBody, signature, secret), true)
  assert.equal(verifyAppyPayWebhookSignature(rawBody, `sha256=${signature}`, secret), true)
  assert.equal(verifyAppyPayWebhookSignature(rawBody, "deadbeef".repeat(8), secret), false)
  assert.equal(verifyAppyPayWebhookSignature(rawBody, signature, undefined), false)
})

test("mapAppyPayStatusToMedusa covers all AppyPay lifecycle states", () => {
  assert.equal(mapAppyPayStatusToMedusa("Success"), "captured")
  assert.equal(mapAppyPayStatusToMedusa("Authorized"), "authorized")
  assert.equal(mapAppyPayStatusToMedusa("Pending"), "pending")
  assert.equal(mapAppyPayStatusToMedusa("Expired"), "canceled")
  assert.equal(mapAppyPayStatusToMedusa("Failed"), "error")
})

test("notifications escape HTML XSS payloads and format WhatsApp Angola recipients", () => {
  assert.equal(formatWhatsAppRecipient("923 111 222"), "244923111222")
  assert.equal(escapeNotificationHtml('<script>alert("x")</script>'), "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;")

  const email = renderOrderEmailTemplate("payment-reference", {
    displayId: 42,
    storeName: '<Loja & "Moda">',
    customerName: "Ana <script>",
    totalAmount: 18500,
    currencyCode: "aoa",
    referenceEntity: "00191",
    referenceNumber: "918273645",
  })

  assert.ok(!email.html.includes("<script>"))
  assert.ok(email.html.includes("Entidade:"))
  assert.ok(email.html.includes("918273645"))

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

test("getIntegrationsSummary reports status without leaking secret values and includes AOA in search", () => {
  assert.ok(PRICE_CURRENCIES.includes("aoa"))

  const summary = getIntegrationsSummary({
    APPYPAY_CLIENT_ID: "cid_public",
    APPYPAY_CLIENT_SECRET: "super-secret-value-never-leak",
    APPYPAY_RESOURCE: "appypay-api",
    RESEND_API_KEY: "re_secret_never_leak",
    RESEND_FROM_EMAIL: "pedidos@myshop.ao",
  })

  const serialized = JSON.stringify(summary)
  assert.equal(serialized.includes("super-secret-value-never-leak"), false)
  assert.equal(serialized.includes("re_secret_never_leak"), false)
  assert.equal(summary.items.find((i) => i.id === "appypay")?.configured, true)
  assert.equal(summary.items.find((i) => i.id === "resend")?.configured, true)
  assert.equal(summary.items.find((i) => i.id === "whatsapp")?.configured, false)
})
