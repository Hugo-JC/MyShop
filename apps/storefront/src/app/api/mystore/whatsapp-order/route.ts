import { getCurrentTenantSlug } from "@lib/data/cookies"
import { normalizeTenantSlug } from "@lib/tenant"
import { NextRequest, NextResponse } from "next/server"

export const dynamic = "force-dynamic"

const BACKEND_URL = (
  process.env.MEDUSA_BACKEND_URL ||
  process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL ||
  "http://localhost:9000"
).replace(/\/+$/, "")

const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY || ""
const CART_ID_PATTERN = /^[a-zA-Z0-9_-]{4,128}$/

const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
}

const cleanStr = (value: unknown, maxLen: number) =>
  typeof value === "string" ? value.trim().slice(0, maxLen) : ""

export async function POST(req: NextRequest) {
  let rawBody: unknown
  try {
    rawBody = await req.json()
  } catch {
    return NextResponse.json(
      { ok: false, error: "Dados do pedido inválidos." },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
    return NextResponse.json(
      { ok: false, error: "Dados do pedido inválidos." },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }
  const body = rawBody as Record<string, unknown>

  const cartId = typeof body.cart_id === "string" ? body.cart_id.trim() : ""
  if (!CART_ID_PATTERN.test(cartId)) {
    return NextResponse.json(
      { ok: false, error: "Identificador de carrinho inválido." },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const tenantHeader =
    normalizeTenantSlug(req.headers.get("x-mystore-tenant")) ||
    normalizeTenantSlug(req.headers.get("x-myshop-tenant")) ||
    normalizeTenantSlug(await getCurrentTenantSlug()) ||
    ""

  try {
    const backendRes = await fetch(`${BACKEND_URL}/store/mystore/whatsapp-order`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(PUBLISHABLE_KEY ? { "x-publishable-api-key": PUBLISHABLE_KEY } : {}),
        ...(tenantHeader ? { "x-mystore-tenant": tenantHeader } : {}),
      },
      body: JSON.stringify({
        cart_id: cartId,
        customer_name: cleanStr(body.customer_name, 120),
        customer_phone: cleanStr(body.customer_phone, 40),
        customer_email: cleanStr(body.customer_email, 254),
        address_line: cleanStr(body.address_line, 240),
        city: cleanStr(body.city, 100),
        province: cleanStr(body.province, 100),
        delivery_notes: cleanStr(body.delivery_notes, 500),
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
    })

    const data = await backendRes.json().catch(() => ({}))
    return NextResponse.json(data, {
      status: backendRes.status,
      headers: NO_STORE_HEADERS,
    })
  } catch {
    return NextResponse.json(
      {
        ok: false,
        error: "Não foi possível contactar o servidor de pedidos neste momento.",
      },
      { status: 502, headers: NO_STORE_HEADERS }
    )
  }
}
