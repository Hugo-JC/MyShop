import assert from "node:assert/strict"
import test from "node:test"
import {
  buildCustomerWhatsAppOrderText,
  computeOrderCompletionPlan,
  formatMerchantNewOrderAlert,
  formatOrderMoney,
  isWhatsAppChannelOrder,
  resolveStoreWhatsAppAlertRecipients,
  resolveStoreWhatsAppNumber,
} from "../order-lifecycle"

test("formatOrderMoney formats AOA as Kwanza integer and handles other currencies", () => {
  const aoa = formatOrderMoney(15000, "aoa")
  assert.ok(aoa.endsWith("Kz"))
  assert.ok(aoa.includes("15"))
  assert.ok(formatOrderMoney(42.5, "eur").includes("42"))
})

test("computeOrderCompletionPlan plans all remaining steps for new WhatsApp order", () => {
  const plan = computeOrderCompletionPlan({
    id: "order_1",
    status: "pending",
    payment_status: "awaiting",
    fulfillment_status: "not_fulfilled",
    metadata: { order_channel: "whatsapp" },
    items: [{ id: "li_1", title: "Produto A", quantity: 2 }],
    fulfillments: [],
    payment_collections: [
      {
        id: "pc_1",
        payments: [{ id: "pay_1", provider_id: "pp_system_default", captured_at: null }],
      },
    ],
  })

  assert.equal(plan.stage, "new_whatsapp")
  assert.equal(plan.isPaid, false)
  assert.equal(plan.isDelivered, false)
  assert.equal(plan.needsPaymentCapture, true)
  assert.deepEqual(plan.pendingPaymentIds, ["pay_1"])
  assert.equal(plan.needsFulfillment, true)
  assert.equal(plan.needsOrderComplete, true)
})

test("computeOrderCompletionPlan marks fully captured, delivered, completed order as idempotent", () => {
  const plan = computeOrderCompletionPlan({
    id: "order_2",
    status: "completed",
    payment_status: "captured",
    fulfillment_status: "delivered",
    items: [{ id: "li_1", quantity: 1 }],
    fulfillments: [
      { id: "ful_1", shipped_at: new Date(), delivered_at: new Date() },
    ],
    payment_collections: [
      {
        id: "pc_1",
        payments: [{ id: "pay_1", captured_at: new Date() }],
      },
    ],
  })

  assert.equal(plan.stage, "completed")
  assert.equal(plan.isPaid, true)
  assert.equal(plan.isDelivered, true)
  assert.equal(plan.isCompleted, true)
  assert.equal(plan.needsPaymentCapture, false)
  assert.equal(plan.needsFulfillment, false)
  assert.equal(plan.needsDeliveryMark, false)
  assert.equal(plan.needsOrderComplete, false)
})

test("computeOrderCompletionPlan blocks mutations for canceled orders", () => {
  const plan = computeOrderCompletionPlan({
    id: "order_3",
    status: "canceled",
    payment_status: "awaiting",
    fulfillment_status: "not_fulfilled",
    items: [{ id: "li_1", quantity: 1 }],
  })

  assert.equal(plan.stage, "canceled")
  assert.equal(plan.isCanceled, true)
  assert.equal(plan.needsPaymentCapture, false)
  assert.equal(plan.needsFulfillment, false)
  assert.equal(plan.needsOrderComplete, false)
})

test("store WhatsApp resolution and alert formatting work cleanly", () => {
  assert.equal(
    resolveStoreWhatsAppNumber({ whatsapp_phone: "+244 923 111 222" }, null),
    "244923111222"
  )
  assert.equal(
    resolveStoreWhatsAppNumber({}, "923 444 555"),
    "244923444555"
  )
  assert.deepEqual(
    resolveStoreWhatsAppAlertRecipients({
      whatsapp_phone: "923 444 555",
      alert_email: "loja@example.ao",
    }),
    { phone: "244923444555", email: "loja@example.ao" }
  )

  const snapshot = {
    id: "order_99",
    display_id: 99,
    total: 35000,
    currency_code: "aoa",
    metadata: { order_channel: "whatsapp" },
    shipping_address: {
      first_name: "Ana",
      last_name: "Costa",
      phone: "+244923000111",
      city: "Luanda",
    },
    items: [{ title: "Vestido", quantity: 1 }],
  }
  assert.equal(isWhatsAppChannelOrder(snapshot), true)
  const alert = formatMerchantNewOrderAlert(snapshot, "Loja Moda")
  assert.match(alert, /NOVO PEDIDO #99/)
  assert.match(alert, /WhatsApp/)
  assert.match(alert, /Ana Costa/)

  const customer = buildCustomerWhatsAppOrderText({
    storeName: "Loja Moda",
    orderRef: "#99",
    customerName: "Ana Costa",
    customerPhone: "+244923000111",
    addressLine: "Talatona",
    city: "Luanda",
    currencyCode: "aoa",
    total: 35000,
    items: [{ title: "Vestido", quantity: 1, total: 35000 }],
  })
  assert.match(customer.message, /Vestido/)
  assert.ok(customer.buildLink("923444555")?.startsWith("https://wa.me/244923444555?text="))
})
