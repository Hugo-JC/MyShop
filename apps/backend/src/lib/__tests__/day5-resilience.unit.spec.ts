import { describe, expect, it } from "bun:test"
import { validateProductionEnv, type BackendEnv } from "../env"
import { renderWhatsAppOrderText, sendResendEmail } from "../notifications"
import { computeOrderCompletionPlan } from "../order-lifecycle"

function buildProdEnv(overrides: Partial<BackendEnv> = {}): BackendEnv {
  const strong = "a".repeat(40)
  return {
    NODE_ENV: "production",
    DATABASE_URL: "postgres://user:pass@db.example.com:5432/myshop",
    REDIS_SUPPORTS_LUA: "false",
    STORE_CORS: "https://myshop.ao",
    ADMIN_CORS: "https://admin.myshop.ao",
    AUTH_CORS: "https://myshop.ao",
    JWT_SECRET: `${strong}-jwt`,
    COOKIE_SECRET: `${strong}-cookie`,
    PREVIEW_SECRET: `${strong}-preview`,
    REVALIDATE_SECRET: `${strong}-revalidate`,
    MYSHOP_SSR_SECRET: `${strong}-ssr`,
    TRUSTED_HOSTS: "myshop.ao",
    STOREFRONT_URL: "https://myshop.ao",
    COOKIE_SAME_SITE: "auto",
    CHECKOUT_MODE: "whatsapp",
    WHATSAPP_API_VERSION: "20.0",
    WHATSAPP_DEFAULT_TEMPLATE: "order_confirmation",
    WHATSAPP_TEMPLATE_LANGUAGE: "pt_PT",
    RESEND_FROM_NAME: "MyShop Angola",
    TIGRIS_ENDPOINT: "https://t3.storage.dev",
    TIGRIS_REGION: "auto",
    TIGRIS_BUCKET_VISIBILITY: "private",
    TIGRIS_FORCE_PATH_STYLE: "false",
    MEILISEARCH_PRODUCT_INDEX: "product",
    MCP_ENABLED: "true",
    MCP_TOKEN_PEPPER: `${strong}-pepper`,
    MCP_ALLOW_DCR: "true",
    MCP_APPROVAL_TTL_SECONDS: 600,
    MCP_MAX_BULK_ITEMS: 25,
    SENTRY_TRACES_SAMPLE_RATE: 0.1,
    TRIGGER_API_URL: "https://api.trigger.dev",
    ...overrides,
  }
}

describe("Day 5 production env validation (SEC-07)", () => {
  it("rejects missing DATABASE_URL and weak/default secrets in production", () => {
    expect(() => validateProductionEnv(buildProdEnv({ DATABASE_URL: undefined }))).toThrow()
    expect(() => validateProductionEnv(buildProdEnv({ JWT_SECRET: "short-secret-123" }))).toThrow()
    expect(() =>
      validateProductionEnv(buildProdEnv({ COOKIE_SECRET: `mystore-dev-${"x".repeat(32)}` }))
    ).toThrow()
    expect(() =>
      validateProductionEnv(buildProdEnv({ MCP_TOKEN_PEPPER: "short" }))
    ).toThrow()
  })

  it("warns when Redis is absent in production and stays quiet when configured", () => {
    const withoutRedis = validateProductionEnv(buildProdEnv())
    expect(withoutRedis.warnings.length).toBe(1)
    expect(withoutRedis.warnings[0]).toContain("REDIS_URL")

    const withRedis = validateProductionEnv(
      buildProdEnv({ REDIS_URL: "redis://cache.example.com:6379" })
    )
    expect(withRedis.warnings.length).toBe(0)
  })
})

describe("Day 5 notifications and order lifecycle idempotency", () => {
  it("renders merchant-new-order and order-completed WhatsApp messages cleanly", () => {
    const merchant = renderWhatsAppOrderText("merchant-new-order", {
      displayId: 42,
      storeName: "Loja Luanda",
      customerName: "Maria Silva",
      totalAmount: 25000,
      currencyCode: "aoa",
      shippingAddressText: "Talatona, Luanda",
    })
    expect(merchant).toContain("NOVO PEDIDO #42")
    expect(merchant).toContain("Maria Silva")

    const completed = renderWhatsAppOrderText("order-completed", {
      displayId: 42,
      storeName: "Loja Luanda",
      customerName: "Maria Silva",
      totalAmount: 25000,
      currencyCode: "aoa",
    })
    expect(completed).toContain("Entregue e Paga")
  })

  it("blocks CRLF header injection attempts in sendResendEmail", async () => {
    await expect(
      sendResendEmail({
        to: "victim@example.com\r\nBcc: evil@example.com",
        template: "order-confirmation",
        data: { storeName: "Loja" },
      })
    ).rejects.toThrow()
  })

  it("returns no pending steps when an order is already completed, paid, and delivered", () => {
    const plan = computeOrderCompletionPlan({
      id: "order_1",
      status: "completed",
      payment_status: "captured",
      fulfillment_status: "delivered",
      items: [{ id: "item_1", quantity: 1 }],
      fulfillments: [
        {
          id: "ful_1",
          shipped_at: "2026-01-01T10:00:00.000Z",
          delivered_at: "2026-01-01T12:00:00.000Z",
        },
      ],
      payment_collections: [
        {
          id: "paycol_1",
          payments: [{ id: "pay_1", captured_at: "2026-01-01T10:05:00.000Z" }],
        },
      ],
    })

    expect(plan.isCompleted).toBe(true)
    expect(plan.isPaid).toBe(true)
    expect(plan.isDelivered).toBe(true)
    expect(plan.needsPaymentCapture).toBe(false)
    expect(plan.needsFulfillment).toBe(false)
    expect(plan.needsShipment).toBe(false)
    expect(plan.needsDeliveryMark).toBe(false)
    expect(plan.needsOrderComplete).toBe(false)
  })
})
