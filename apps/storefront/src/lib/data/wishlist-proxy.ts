import "server-only"
import {
  getAuthHeaders,
  getCookieSecurityOptions,
  getWishlistGuestCookie,
  WISHLIST_GUEST_COOKIE,
} from "@lib/data/cookies"
import { mockMyStoreFetch, shouldUseMockMyStore } from "@lib/mock-mystore"
import { NextRequest, NextResponse } from "next/server"

const BACKEND_URL =
  process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL || "http://localhost:9000"
const PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY || "pk_mock"

function extractGuestIdFromSetCookie(setCookies: string[]): string | null {
  for (const header of setCookies) {
    const match = header.match(
      new RegExp(`(?:^|;\\s*)${WISHLIST_GUEST_COOKIE}=([^;]+)`)
    )
    if (match && match[1]) {
      return decodeURIComponent(match[1])
    }
  }
  return null
}

function extractGuestIdFromRequest(req: NextRequest): string | null {
  return (
    req.cookies.get(WISHLIST_GUEST_COOKIE)?.value ??
    req.cookies.get("_myshop_wl_guest")?.value ??
    null
  )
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
  const guestFromReq = extractGuestIdFromRequest(req)
  const guestFromServer = await getWishlistGuestCookie()
  const guestCookieValue = guestFromReq ?? guestFromServer?.value ?? null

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
      response.cookies.set(WISHLIST_GUEST_COOKIE, mockGuestId, cookieOpts)
    }

    return response
  }

  if (shouldUseMockMyStore()) {
    return runMockFallback(200)
  }

  try {
    const forwardHeaders: Record<string, string> = {
      "x-publishable-api-key": PUBLISHABLE_KEY,
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...authHeaders,
    }

    if (guestCookieValue) {
      forwardHeaders.cookie = `${WISHLIST_GUEST_COOKIE}=${guestCookieValue}`
    }

    const backendUrl = BACKEND_URL.replace(/\/+$/, "")
    const upstream = await fetch(`${backendUrl}${options.path}`, {
      method: options.method,
      headers: forwardHeaders,
      body: options.body ? JSON.stringify(options.body) : undefined,
      cache: "no-store",
    })

    const data = await upstream.json().catch(() => ({}))

    if (!upstream.ok && upstream.status >= 500) {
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
        WISHLIST_GUEST_COOKIE,
        newGuestCookieValue,
        cookieOpts
      )
    }

    return response
  } catch {
    return runMockFallback(200)
  }
}
