import "server-only"
import {
  getAuthHeaders,
  getCookieSecurityOptions,
  getWishlistGuestCookieName,
  WISHLIST_GUEST_COOKIE,
} from "@lib/data/cookies"
import { mockMyStoreFetch, shouldUseMockMyStore } from "@lib/mock-mystore"
import { resolveTenantSlug } from "@lib/tenant"
import { NextRequest, NextResponse } from "next/server"

const BACKEND_URL =
  process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL || "http://localhost:9000"
const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY || ""

const GUEST_COOKIE_PATTERN = new RegExp(
  `(?:^|;\\s*)${WISHLIST_GUEST_COOKIE}=([^;]+)`
)
const SAFE_GUEST_COOKIE_VALUE = /^[a-zA-Z0-9._:-]{1,200}$/

function extractGuestIdFromSetCookie(setCookies: string[]): string | null {
  for (const header of setCookies) {
    const match = header.match(GUEST_COOKIE_PATTERN)
    if (match && match[1]) {
      try {
        const decoded = decodeURIComponent(match[1])
        return SAFE_GUEST_COOKIE_VALUE.test(decoded) ? decoded : null
      } catch {
        return null
      }
    }
  }
  return null
}

export async function proxyWishlistRequest(
  req: NextRequest,
  options: {
    method: "GET" | "POST" | "DELETE"
    path: string
    body?: Record<string, unknown>
  }
): Promise<NextResponse> {
  const authHeaders = await getAuthHeaders()
  const tenantSlug = resolveTenantSlug([
    req.headers.get("x-mystore-tenant"),
  ])
  const guestCookieName = getWishlistGuestCookieName(tenantSlug)
  const guestCookieValue = req.cookies.get(guestCookieName)?.value ?? null

  const runMockFallback = async (status = 200) => {
    let mockGuestId = guestCookieValue
    let shouldSetMockCookie = false
    if (!mockGuestId && options.method === "POST") {
      mockGuestId = `mock_guest_${crypto.randomUUID()}`
      shouldSetMockCookie = true
    }

    const mockPayload = await mockMyStoreFetch<Record<string, unknown>>(
      options.path,
      {
        method: options.method,
        body: options.body,
        headers: {
          ...authHeaders,
          "x-mystore-tenant": tenantSlug,
          ...(mockGuestId ? { "x-mystore-guest": mockGuestId } : {}),
        },
      }
    )

    const response = NextResponse.json(mockPayload, {
      status,
      headers: {
        "Cache-Control": "private, no-store",
      },
    })

    if (shouldSetMockCookie && mockGuestId) {
      const cookieOpts = await getCookieSecurityOptions({
        httpOnly: true,
        maxAge: 60 * 60 * 24 * 30,
      })
      response.cookies.set(guestCookieName, mockGuestId, cookieOpts)
    }

    return response
  }

  if (shouldUseMockMyStore()) {
    return runMockFallback(200)
  }

  try {
    const forwardHeaders: Record<string, string> = {
      "x-publishable-api-key": PUBLISHABLE_KEY,
      "x-mystore-tenant": tenantSlug,
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...authHeaders,
    }

    if (guestCookieValue && SAFE_GUEST_COOKIE_VALUE.test(guestCookieValue)) {
      forwardHeaders.cookie = `${WISHLIST_GUEST_COOKIE}=${guestCookieValue}`
    }

    const backendUrl = BACKEND_URL.replace(/\/+$/, "")
    const upstream = await fetch(`${backendUrl}${options.path}`, {
      method: options.method,
      headers: forwardHeaders,
      body: options.body ? JSON.stringify(options.body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    })

    const data = await upstream.json().catch(() => ({}))

    if (!upstream.ok && upstream.status >= 500 && shouldUseMockMyStore()) {
      return runMockFallback(200)
    }

    const response = NextResponse.json(data, {
      status: upstream.status,
      headers: {
        "Cache-Control": "private, no-store",
      },
    })

    const setCookies =
      typeof upstream.headers.getSetCookie === "function"
        ? upstream.headers.getSetCookie()
        : []

    const newGuestCookieValue = extractGuestIdFromSetCookie(setCookies)
    if (newGuestCookieValue) {
      const cookieOpts = await getCookieSecurityOptions({
        httpOnly: true,
        maxAge: 60 * 60 * 24 * 30,
      })
      response.cookies.set(
        guestCookieName,
        newGuestCookieValue,
        cookieOpts
      )
    }

    return response
  } catch {
    if (shouldUseMockMyStore()) {
      return runMockFallback(200)
    }
    return NextResponse.json(
      { ok: false, message: "Wishlist service unavailable" },
      { status: 502, headers: { "Cache-Control": "private, no-store" } }
    )
  }
}
