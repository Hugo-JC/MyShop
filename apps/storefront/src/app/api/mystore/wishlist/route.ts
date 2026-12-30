import { proxyWishlistRequest } from "@lib/data/wishlist-proxy"
import { NextRequest } from "next/server"

export async function GET(req: NextRequest) {
  const scope = req.nextUrl.searchParams.get("scope")
  const path =
    scope === "all"
      ? "/store/mystore/wishlist?scope=all"
      : "/store/mystore/wishlist"
  return proxyWishlistRequest(req, {
    method: "GET",
    path,
  })
}
