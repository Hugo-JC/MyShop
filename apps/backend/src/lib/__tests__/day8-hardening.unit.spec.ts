import { buildWhatsAppDeepLink, truncateUtf16Safe } from "../phone"
import {
  buildCustomerWhatsAppOrderText,
  formatMerchantNewOrderAlert,
  formatOrderMoney,
  resolveStoreWhatsAppAlertRecipients,
} from "../order-lifecycle"
import { enforceTenantTaxonomyScopeMiddleware } from "../admin-tenant-taxonomy"

describe("Day 8 backend hardening", () => {
  test("truncateUtf16Safe never splits UTF-16 surrogate pairs", () => {
    const text = "abcdefghi😀end"
    // Emoji starts at index 9 (length 2: high surrogate at 9, low at 10)
    const cut = truncateUtf16Safe(text, 10)
    expect(cut).toBe("abcdefghi")
    expect(() => encodeURIComponent(cut)).not.toThrow()
    expect(truncateUtf16Safe(text, 11)).toBe("abcdefghi😀")
  })

  test("buildWhatsAppDeepLink survives emojis on boundary, lone surrogates, and control chars", () => {
    const emojiHeavy = `${"a".repeat(3499)}😀\uD800\x00\x07nota`
    const link = buildWhatsAppDeepLink("+244 923 456 789", emojiHeavy)
    expect(link).toBeTruthy()
    expect(link!.startsWith("https://wa.me/244923456789?text=")).toBe(true)
    const decoded = decodeURIComponent(link!.split("?text=")[1])
    expect(decoded).not.toContain("\x00")
    expect(decoded).not.toContain("\x07")
    expect(decoded.length).toBeLessThanOrEqual(3500)
  })

  test("order-lifecycle guards NaN, Infinity, negative quantities, and invalid emails", () => {
    expect(formatOrderMoney(Number.NaN, "aoa")).toBe("0 Kz")
    expect(formatOrderMoney(Number.POSITIVE_INFINITY, "aoa")).toBe("0 Kz")

    const badEmail = resolveStoreWhatsAppAlertRecipients(
      { whatsapp_phone: "+244923000111", alert_email: "dono@loja.ao\r\nBcc:evil@x.com" },
      null
    )
    expect(badEmail.phone).toBe("244923000111")
    expect(badEmail.email).toBeNull()

    const noDomain = resolveStoreWhatsAppAlertRecipients(
      { alert_email: "sem-dominio@localhost" },
      null
    )
    expect(noDomain.email).toBeNull()

    const alert = formatMerchantNewOrderAlert(
      {
        id: "ord_1",
        total: Number.NaN,
        currency_code: "aoa",
        items: [{ id: "i1", quantity: Number.NaN }],
      },
      "Loja Teste"
    )
    expect(alert).toContain("Artigos: 1")
    expect(alert).not.toContain("NaN")

    const { message } = buildCustomerWhatsAppOrderText({
      storeName: "Loja Teste",
      customerName: "Ana\r\nSilva",
      customerPhone: "+244923111222",
      addressLine: "Rua 1\nBloco B",
      city: "Luanda",
      items: [
        {
          title: "Camisa\nPreta",
          quantity: Number.NaN,
          unitPrice: Number.POSITIVE_INFINITY,
          total: Number.NaN,
        },
      ],
    })
    expect(message).toContain("• 1x Camisa Preta")
    expect(message).toContain("Nome: Ana Silva")
    expect(message).toContain("Morada: Rua 1 Bloco B")
    expect(message).not.toContain("NaN")
    expect(message).not.toContain("Infinity")
  })

  test("enforceTenantTaxonomyScopeMiddleware returns 400 on malformed percent-encoding", async () => {
    let statusCode = 0
    let body: Record<string, unknown> | null = null
    const req = {
      originalUrl: "/store/product-categories/%E0%A4%A",
      url: "/store/product-categories/%E0%A4%A",
      myshop_tenant: { id: "mstore_1", sales_channel_id: "sc_1" },
      scope: {},
    } as never
    const res = {
      json(payload: Record<string, unknown>) {
        body = payload
        return this
      },
      status(code: number) {
        statusCode = code
        return this
      },
      locals: {},
    } as never

    let calledNext = false
    await enforceTenantTaxonomyScopeMiddleware(req, res, () => {
      calledNext = true
    })

    expect(calledNext).toBe(false)
    expect(statusCode).toBe(400)
    expect(body).toEqual({
      type: "invalid_data",
      message: "Identificador invalido.",
    })
  })
})
