import { NextResponse } from "next/server"
import { cookies as nextCookies } from "next/headers"
import { isJwtExpired } from "@lib/util/jwt"
import {
  extractCustomerAvatarMeta,
  type CustomerSessionInfo,
} from "@lib/customer-avatar"

export const dynamic = "force-dynamic"

const BACKEND_URL = (
  process.env.MEDUSA_BACKEND_URL ||
  process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL ||
  "http://localhost:9000"
).replace(/\/+$/, "")

const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY || ""

const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
}

export async function GET() {
  const cookieStore = await nextCookies()
  const token =
    cookieStore.get("_mystore_jwt")?.value ??
    cookieStore.get("_medusa_jwt")?.value

  if (!token || isJwtExpired(token)) {
    return NextResponse.json(
      { authenticated: false },
      { status: 200, headers: NO_STORE_HEADERS }
    )
  }

  try {
    const res = await fetch(
      `${BACKEND_URL}/store/customers/me?fields=id,first_name,last_name,email,metadata`,
      {
        method: "GET",
        headers: {
          authorization: `Bearer ${token}`,
          ...(PUBLISHABLE_KEY ? { "x-publishable-api-key": PUBLISHABLE_KEY } : {}),
        },
        cache: "no-store",
        signal: AbortSignal.timeout(4000),
      }
    )

    if (!res.ok) {
      return NextResponse.json(
        { authenticated: false },
        { status: 200, headers: NO_STORE_HEADERS }
      )
    }

    const data = (await res.json()) as {
      customer?: {
        id?: string
        first_name?: string | null
        last_name?: string | null
        email?: string
        metadata?: Record<string, unknown> | null
      }
    }

    if (!data.customer?.id || !data.customer.email) {
      return NextResponse.json(
        { authenticated: false },
        { status: 200, headers: NO_STORE_HEADERS }
      )
    }

    const avatarMeta = extractCustomerAvatarMeta(data.customer.metadata)
    const customer: CustomerSessionInfo = {
      id: data.customer.id,
      first_name: data.customer.first_name ?? null,
      last_name: data.customer.last_name ?? null,
      email: data.customer.email,
      avatar_type: avatarMeta.avatar_type,
      avatar_preset_id: avatarMeta.avatar_preset_id,
      avatar_url: avatarMeta.avatar_url,
    }

    return NextResponse.json(
      { authenticated: true, customer },
      { status: 200, headers: NO_STORE_HEADERS }
    )
  } catch {
    return NextResponse.json(
      { authenticated: false },
      { status: 200, headers: NO_STORE_HEADERS }
    )
  }
}
