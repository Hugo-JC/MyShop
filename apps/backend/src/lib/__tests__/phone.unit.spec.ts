import assert from "node:assert/strict"
import test from "node:test"
import {
  buildWhatsAppDeepLink,
  normalizeAngolaPhone,
  normalizeWhatsAppDigits,
  tryNormalizeWhatsAppDigits,
} from "../phone"

test("normalizeAngolaPhone normalizes local 9-digit and +244 formats", () => {
  assert.deepEqual(normalizeAngolaPhone("923 456 789"), {
    local9: "923456789",
    e164: "+244923456789",
    compact: "244923456789",
    masked: "923 *** 789",
  })
  assert.equal(normalizeAngolaPhone("+244 923-456-789").compact, "244923456789")
  assert.equal(normalizeAngolaPhone("00244923456789").local9, "923456789")
  assert.throws(() => normalizeAngolaPhone("823456789"))
})

test("normalizeWhatsAppDigits handles international numbers and rejects invalid ones", () => {
  assert.equal(normalizeWhatsAppDigits("923 456 789"), "244923456789")
  assert.equal(normalizeWhatsAppDigits("+351 912 345 678"), "351912345678")
  assert.equal(tryNormalizeWhatsAppDigits("12"), null)
  assert.equal(tryNormalizeWhatsAppDigits(""), null)
  assert.throws(() => normalizeWhatsAppDigits("abc"))
})

test("buildWhatsAppDeepLink builds safe https://wa.me URLs only for valid digits", () => {
  const link = buildWhatsAppDeepLink("+244 923 456 789", "Olá Loja! Pedido #101")
  assert.equal(
    link,
    "https://wa.me/244923456789?text=Ol%C3%A1%20Loja!%20Pedido%20%23101"
  )
  assert.equal(buildWhatsAppDeepLink("invalid", "oi"), null)
})
