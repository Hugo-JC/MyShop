import { proxyWishlistRequest } from "@lib/data/wishlist-proxy"
import { NextRequest } from "next/server"

export async function GET(req: NextRequest) {
  return proxyWishlistRequest(req, {
    method: "GET",
    path: "/store/mystore/wishlist",
  })
}
