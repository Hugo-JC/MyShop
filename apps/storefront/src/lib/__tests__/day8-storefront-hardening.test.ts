import { describe, expect, mock, test } from "bun:test"

mock.module("server-only", () => ({}))
mock.module("next/headers", () => ({
  headers: async () => new Headers(),
}))

const { toJsonLd } = await import("../util/product-structured-data")
const { getRequestOrigin } = await import("../util/site")

describe("Day 8 storefront hardening", () => {
  test("toJsonLd escapes angle brackets, ampersand, and Unicode line separators", () => {
    const raw = {
      name: "</script><script>alert(1)</script>&\u2028\u2029",
    }
    const serialized = toJsonLd(raw)
    expect(serialized).not.toContain("</script>")
    expect(serialized).not.toContain("<")
    expect(serialized).not.toContain(">")
    expect(serialized).not.toContain("&")
    expect(serialized).not.toContain("\u2028")
    expect(serialized).not.toContain("\u2029")
    expect(serialized).toContain("\\u003c/script\\u003e")
    expect(serialized).toContain("\\u0026")
    expect(serialized).toContain("\\u2028")
    expect(serialized).toContain("\\u2029")
    expect(JSON.parse(serialized)).toEqual(raw)
  })

  test("getRequestOrigin rejects spoofed protocols and invalid forwarded hosts", () => {
    const prevBase = process.env.NEXT_PUBLIC_BASE_URL
    delete process.env.NEXT_PUBLIC_BASE_URL
    try {
      const badProto = new Request("http://localhost:3000/buy/v1:1", {
        headers: {
          "x-forwarded-proto": "javascript",
          "x-forwarded-host": "loja.myshop.ao",
        },
      })
      expect(getRequestOrigin(badProto)).toBe("https://loja.myshop.ao")

      const badHost = new Request("http://localhost:3000/buy/v1:1", {
        headers: {
          "x-forwarded-proto": "https",
          "x-forwarded-host": "evil.com/path#fragment",
        },
      })
      expect(getRequestOrigin(badHost)).toBe("http://localhost:3000")

      const valid = new Request("http://localhost:3000/buy/v1:1", {
        headers: {
          "x-forwarded-proto": "http",
          "x-forwarded-host": "127.0.0.1:3000",
        },
      })
      expect(getRequestOrigin(valid)).toBe("http://127.0.0.1:3000")
    } finally {
      if (prevBase !== undefined) {
        process.env.NEXT_PUBLIC_BASE_URL = prevBase
      }
    }
  })
})
