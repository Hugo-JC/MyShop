import { proxyWishlistRequest } from "@lib/data/wishlist-proxy"
import { NextRequest } from "next/server"

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ productId: string }> }
) {
  const { productId } = await context.params
  return proxyWishlistRequest(req, {
    method: "DELETE",
    path: `/store/mystore/wishlist/items/${encodeURIComponent(productId)}`,
  })
}
