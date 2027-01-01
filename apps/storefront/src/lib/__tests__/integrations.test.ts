import assert from "node:assert/strict"
import test from "node:test"
import { resolveCheckoutMode } from "../checkout-config"
import { SEARCH_PRICE_CURRENCIES, priceAttribute } from "../search-currencies"
import {
  buildWhatsAppCheckoutUrl,
  buildWhatsAppOrderMessage,
  normalizeWhatsAppPhone,
  validateWhatsAppCustomerForm,
} from "../util/whatsapp-checkout"

test("SEARCH_PRICE_CURRENCIES includes AOA first alongside EUR and USD", () => {
  assert.deepEqual(SEARCH_PRICE_CURRENCIES, ["aoa", "eur", "usd"])
  assert.equal(priceAttribute("min_price", "aoa"), "min_price_aoa")
  assert.equal(priceAttribute("min_price", "AOA"), "min_price_aoa")
  assert.equal(priceAttribute("min_price", "jpy"), "min_price_aoa")
})

test("resolveCheckoutMode defaults to whatsapp and only unlocks full explicitly", () => {
  assert.equal(resolveCheckoutMode(undefined), "whatsapp")
  assert.equal(resolveCheckoutMode(""), "whatsapp")
  assert.equal(resolveCheckoutMode("whatsapp"), "whatsapp")
  assert.equal(resolveCheckoutMode("full"), "full")
  assert.equal(resolveCheckoutMode("FULL"), "full")
})

test("normalizeWhatsAppPhone handles Angola local and international numbers", () => {
  assert.equal(normalizeWhatsAppPhone("923 456 789"), "244923456789")
  assert.equal(normalizeWhatsAppPhone("+244 923 456 789"), "244923456789")
  assert.equal(normalizeWhatsAppPhone("00351912345678"), "351912345678")
  assert.equal(normalizeWhatsAppPhone("1234"), null)
  assert.equal(normalizeWhatsAppPhone(""), null)
})

test("validateWhatsAppCustomerForm enforces basic delivery and contact fields", () => {
  const valid = validateWhatsAppCustomerForm({
    customerName: "Maria Fernandes",
    customerPhone: "+244 923 456 789",
    customerEmail: "maria@example.com",
    addressLine: "Rua Amílcar Cabral, Maianga",
    city: "Luanda",
    province: "Luanda",
  })
  assert.equal(valid.valid, true)
  assert.equal(valid.normalizedPhone, "244923456789")

  const invalid = validateWhatsAppCustomerForm({
    customerName: "M",
    customerPhone: "123",
    customerEmail: "nao-e-email",
    addressLine: "A",
    city: "",
  })
  assert.equal(invalid.valid, false)
  assert.ok(invalid.errors.customerName)
  assert.ok(invalid.errors.customerPhone)
  assert.ok(invalid.errors.customerEmail)
  assert.ok(invalid.errors.addressLine)
  assert.ok(invalid.errors.city)
})

test("buildWhatsAppOrderMessage and buildWhatsAppCheckoutUrl produce safe wa.me link", () => {
  const message = buildWhatsAppOrderMessage({
    storeName: "Loja Teste",
    orderRef: "#1042",
    customer: {
      customerName: "João Silva",
      customerPhone: "+244 923 000 111",
      addressLine: "Centralidade do Kilamba, Bloco B",
      city: "Belas",
      province: "Luanda",
      deliveryNotes: "Entregar após as 17h",
    },
    currencyCode: "aoa",
    total: 25000,
    items: [{ title: "Camisola Preta", variantTitle: "L", quantity: 2, total: 25000 }],
  })
  assert.match(message, /#1042/)
  assert.match(message, /Camisola Preta/)
  assert.match(message, /João Silva/)
  assert.match(message, /Kilamba/)

  const url = buildWhatsAppCheckoutUrl("+244 923 456 789", message)
  assert.ok(url?.startsWith("https://wa.me/244923456789?text="))
  assert.equal(buildWhatsAppCheckoutUrl("abc", message), null)
})
