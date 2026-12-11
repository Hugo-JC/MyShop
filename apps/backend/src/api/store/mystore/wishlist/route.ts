import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { readHydratedWishlist } from "../../../../lib/wishlist-helper"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const wishlist = await readHydratedWishlist(req)
  return res.status(200).json({ wishlist })
}
