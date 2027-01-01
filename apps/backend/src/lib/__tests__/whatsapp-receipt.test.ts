import assert from "node:assert/strict"
import test from "node:test"
import {
  buildOrderReceiptNotificationData,
  formatPaymentStatusLabel,
  formatWhatsAppRecipient,
  renderWhatsAppOrderText,
} from "../notifications"

test("formatWhatsAppRecipient normalizes Angolan phone numbers", () => {
  assert.equal(formatWhatsAppRecipient("923 456 789"), "244923456789")
  assert.equal(formatWhatsAppRecipient("+244923456789"), "244923456789")
})

test("formatPaymentStatusLabel translates Medusa payment statuses to Portuguese", () => {
  assert.equal(formatPaymentStatusLabel("captured"), "Pago")
  assert.equal(formatPaymentStatusLabel("awaiting"), "Aguardando pagamento")
  assert.equal(formatPaymentStatusLabel("not_paid"), "Por pagar")
})

test("buildOrderReceiptNotificationData and renderWhatsAppOrderText produce complete receipt", () => {
  const data = buildOrderReceiptNotificationData(
    {
      id: "order_123",
      display_id: 42,
      total: 35000,
      subtotal: 32000,
      shipping_total: 3000,
      discount_total: 0,
      currency_code: "aoa",
      payment_status: "captured",
      created_at: "2026-12-29T10:30:00.000Z",
      shipping_address: {
        first_name: "Ana",
        last_name: "Silva",
        address_1: "Rua Amílcar Cabral 15",
        city: "Luanda",
        country_code: "ao",
      },
      items: [
        { title: "Ténis Preto", quantity: 2, unit_price: 16000, total: 32000 },
      ],
      payment_collections: [
        {
          payment_sessions: [
            {
              provider_id: "pp_system_default",
              data: { reference: { entity: "00191", referenceNumber: "123456789" } },
            },
          ],
        },
      ],
    },
    "Loja Angola",
    { receiptUrl: "https://myshop.ao/loja-angola/ao/order/order_123/confirmed" }
  )

  assert.equal(data.receiptReference, "CMP-42")
  assert.equal(data.customerName, "Ana Silva")
  assert.equal(data.items?.length, 1)

  const text = renderWhatsAppOrderText("order-receipt", data)
  assert.ok(text.includes("COMPROVATIVO DE ENCOMENDA — LOJA ANGOLA"))
  assert.ok(text.includes("CMP-42"))
  assert.ok(text.includes("Encomenda: #42"))
  assert.ok(text.includes("Ana Silva"))
  assert.ok(text.includes("Rua Amílcar Cabral 15, Luanda, AO"))
  assert.ok(text.includes("2x Ténis Preto"))
  assert.ok(text.includes("Estado do pagamento: Pago"))
  assert.ok(text.includes("Entidade: 00191 | Ref: 123456789"))
  assert.ok(text.includes("https://myshop.ao/loja-angola/ao/order/order_123/confirmed"))
})

test("buildOrderReceiptNotificationData strips unsafe receipt URL schemes", () => {
  const data = buildOrderReceiptNotificationData(
    { id: "order_999", total: 1000, currency_code: "aoa" },
    "Loja Teste",
    { receiptUrl: "javascript:alert(1)" }
  )
  assert.equal(data.receiptUrl, undefined)
  const text = renderWhatsAppOrderText("order-receipt", data)
  assert.ok(!text.includes("javascript:"))
})
