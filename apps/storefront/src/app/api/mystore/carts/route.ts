import { NextResponse } from "next/server"
import { getAuthHeaders } from "@lib/data/cookies"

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
  const authHeaders = await getAuthHeaders()
  if (!("authorization" in authHeaders)) {
    return NextResponse.json(
      { carts: [] },
      { status: 200, headers: NO_STORE_HEADERS }
    )
  }

  try {
    const res = await fetch(`${BACKEND_URL}/store/mystore/carts`, {
      method: "GET",
      headers: {
        ...authHeaders,
        ...(PUBLISHABLE_KEY ? { "x-publishable-api-key": PUBLISHABLE_KEY } : {}),
      },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    })

    if (!res.ok) {
      return NextResponse.json(
        { carts: [] },
        { status: 200, headers: NO_STORE_HEADERS }
      )
    }

    const data = (await res.json().catch(() => ({ carts: [] }))) as {
      carts?: unknown[]
    }

    return NextResponse.json(
      { carts: Array.isArray(data.carts) ? data.carts : [] },
      { status: 200, headers: NO_STORE_HEADERS }
    )
  } catch {
    return NextResponse.json(
      { carts: [] },
      { status: 200, headers: NO_STORE_HEADERS }
    )
  }
}
