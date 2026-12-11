import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { readHydratedWishlist } from "../../../../../lib/wishlist-helper"

export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const wishlist = await readHydratedWishlist(req, {
    customerId: req.auth_context.actor_id,
    guestTokenHash: null,
  })

  return res.status(200).json({ wishlist })
}
