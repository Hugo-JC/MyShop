/// <reference types="jest" />
import {
  DEFAULT_SECTIONS,
  OBSIDIAN_NOIR_DEFAULT_SETTINGS,
  validateMindshopTheme,
} from "../theme-guardrails"
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  apiSecurityHeadersMiddleware,
  isOriginAllowed,
  isTrustedHost,
  normalizeSafeHost,
  originGuardMiddleware,
  resolveSafeClientIp,
  signGuestToken,
  signPreviewToken,
  verifyGuestToken,
  verifyPreviewToken,
} from "../security"

describe("theme-guardrails", () => {
  it("accepts the official Obsidian Noir preset", () => {
    const res = validateMindshopTheme(
      OBSIDIAN_NOIR_DEFAULT_SETTINGS,
      DEFAULT_SECTIONS
    )
    expect(res.valid).toBe(true)
    expect(res.report.is_valid).toBe(true)
  })

  it("rejects unsafe javascript asset URLs", () => {
    const mutated = {
      ...OBSIDIAN_NOIR_DEFAULT_SETTINGS,
      hero: {
        ...OBSIDIAN_NOIR_DEFAULT_SETTINGS.hero,
        image_url: "javascript:alert(1)",
      },
    }
    const res = validateMindshopTheme(mutated, DEFAULT_SECTIONS)
    expect(res.valid).toBe(false)
  })

  it("rejects protocol-relative navigation hrefs", () => {
    const mutated = {
      ...OBSIDIAN_NOIR_DEFAULT_SETTINGS,
      hero: {
        ...OBSIDIAN_NOIR_DEFAULT_SETTINGS.hero,
        cta_href: "//evil.example/phish",
      },
    }
    const res = validateMindshopTheme(mutated, DEFAULT_SECTIONS)
    expect(res.valid).toBe(false)
  })
})

describe("security helpers", () => {
  it("validates guest and preview tokens strictly", () => {
    const signedGuest = signGuestToken("guest_abc12345")
    expect(verifyGuestToken(signedGuest)).toBe("guest_abc12345")
    expect(verifyGuestToken(`${signedGuest}.extra`)).toBeNull()
    expect(verifyGuestToken("tampered.sig")).toBeNull()

    const preview = signPreviewToken("store_1", "myshop", 60)
    expect(verifyPreviewToken(preview, "store_1", "myshop")).toBe(true)
    expect(verifyPreviewToken(preview, "store_2", "myshop")).toBe(false)
    expect(verifyPreviewToken(`${preview}.extra`, "store_1", "myshop")).toBe(
      false
    )
  })

  it("enforces strict URL origin checks", () => {
    expect(isOriginAllowed("http://localhost:3000")).toBe(true)
    expect(isOriginAllowed("https://my-app-123.run.app")).toBe(true)
    expect(isOriginAllowed("http://evil.run.app:8080")).toBe(false)
    expect(isOriginAllowed("https://evil.com?.run.app")).toBe(false)
    expect(isOriginAllowed("not-a-url")).toBe(false)
  })

  it("normalizes and checks trusted hosts safely", () => {
    expect(normalizeSafeHost("MyShop.mystore.local:3000")).toBe(
      "myshop.mystore.local"
    )
    expect(normalizeSafeHost(".evil.com")).toBeUndefined()
    expect(isTrustedHost("myshop.mystore.local")).toBe(true)
    expect(isTrustedHost("run.app")).toBe(false)
    expect(isTrustedHost("tenant.example.com", ["tenant.example.com"])).toBe(
      true
    )
  })

  it("sanitizes forwarded client IP values", () => {
    expect(
      resolveSafeClientIp({
        headers: { "x-forwarded-for": "10.0.0.1, 41.223.10.5" },
        ip: "127.0.0.1",
      } as unknown as MedusaRequest)
    ).toBe("41.223.10.5")

    expect(
      resolveSafeClientIp({
        headers: { "x-forwarded-for": "bad\nvalue, 1.2.3.4;evil" },
        ip: "127.0.0.1",
      } as unknown as MedusaRequest)
    ).toBe("127.0.0.1")
  })

  it("blocks cross-site Sec-Fetch-Site and untrusted cookie-mutation Referers", () => {
    const status = jest.fn()
    const json = jest.fn()
    const next = jest.fn()
    const res = { status, json } as unknown as MedusaResponse
    status.mockReturnValue(res)

    originGuardMiddleware(
      {
        method: "POST",
        headers: { "sec-fetch-site": "cross-site" },
      } as unknown as MedusaRequest,
      res,
      next
    )
    expect(status).toHaveBeenCalledWith(403)
    expect(next).not.toHaveBeenCalled()

    status.mockClear()
    originGuardMiddleware(
      {
        method: "POST",
        headers: {
          cookie: "connect.sid=abc",
          referer: "https://evil.example/form",
        },
      } as unknown as MedusaRequest,
      res,
      next
    )
    expect(status).toHaveBeenCalledWith(403)
    expect(next).not.toHaveBeenCalled()

    status.mockClear()
    originGuardMiddleware(
      {
        method: "POST",
        headers: {
          cookie: "connect.sid=abc",
          referer: "http://localhost:3000/checkout",
        },
      } as unknown as MedusaRequest,
      res,
      next
    )
    expect(next).toHaveBeenCalledTimes(1)
  })

  it("sets strict CSP and frame denial headers on JSON API endpoints", () => {
    const headers: Record<string, string> = {}
    const res = {
      setHeader: (k: string, v: string) => {
        headers[k] = v
      },
      removeHeader: () => undefined,
      getHeader: (k: string) => headers[k],
    } as unknown as MedusaResponse
    const req = { headers: {} } as unknown as MedusaRequest
    const next = jest.fn()

    apiSecurityHeadersMiddleware(req, res, next)
    expect(headers["Content-Security-Policy"]).toBe(
      "default-src 'none'; frame-ancestors 'none'"
    )
    expect(headers["X-Frame-Options"]).toBe("DENY")
    expect(headers["X-Content-Type-Options"]).toBe("nosniff")
    expect(next).toHaveBeenCalledTimes(1)
  })
})
