import { proxyWishlistRequest } from "@lib/data/wishlist-proxy"
import { NextRequest, NextResponse } from "next/server"

export async function POST(req: NextRequest) {
  let rawBody: unknown = null
  try {
    rawBody = await req.json()
  } catch {
    return NextResponse.json({ message: "Invalid JSON body" }, { status: 400 })
  }

  if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
    return NextResponse.json({ message: "Invalid JSON body" }, { status: 400 })
  }
  const body = rawBody as Record<string, unknown>

  const productId =
    typeof body.product_id === "string" ? body.product_id.trim() : ""
  if (!productId || productId.length > 128 || /[\s/\\]/.test(productId)) {
    return NextResponse.json(
      { message: "product_id is required" },
      { status: 400 }
    )
  }

  const variantId =
    typeof body.variant_id === "string" ? body.variant_id.trim() : ""
  if (variantId && (variantId.length > 128 || /[\s/\\]/.test(variantId))) {
    return NextResponse.json(
      { message: "Invalid variant_id" },
      { status: 400 }
    )
  }

  return proxyWishlistRequest(req, {
    method: "POST",
    path: "/store/mystore/wishlist/items",
    body: {
      product_id: productId,
      ...(variantId ? { variant_id: variantId } : {}),
      ...(body.metadata && typeof body.metadata === "object" && !Array.isArray(body.metadata)
        ? { metadata: body.metadata }
        : {}),
    },
  })
}
