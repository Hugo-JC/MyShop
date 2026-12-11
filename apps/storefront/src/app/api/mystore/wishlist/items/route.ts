import { proxyWishlistRequest } from "@lib/data/wishlist-proxy"
import { NextRequest, NextResponse } from "next/server"

export async function POST(req: NextRequest) {
  let body: Record<string, unknown> = {}
  try {
    body = (await req.json()) as Record<string, unknown>
  } catch {
    return NextResponse.json({ message: "Invalid JSON body" }, { status: 400 })
  }

  const productId =
    typeof body.product_id === "string" ? body.product_id.trim() : ""
  if (!productId) {
    return NextResponse.json(
      { message: "product_id is required" },
      { status: 400 }
    )
  }

  return proxyWishlistRequest(req, {
    method: "POST",
    path: "/store/mystore/wishlist/items",
    body: {
      product_id: productId,
      ...(typeof body.variant_id === "string"
        ? { variant_id: body.variant_id }
        : {}),
      ...(body.metadata && typeof body.metadata === "object"
        ? { metadata: body.metadata }
        : {}),
    },
  })
}
