import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  createNewGuestId,
  hashGuestToken,
  issueGuestWishlistCookie,
} from "../../../../../lib/security"
import {
  readHydratedWishlist,
  resolveWishlistOwner,
} from "../../../../../lib/wishlist-helper"
import addToWishlistWorkflow from "../../../../../workflows/add-to-wishlist"
import { AddWishlistItemSchema } from "../../middlewares"

export async function POST(
  req: MedusaRequest<AddWishlistItemSchema>,
  res: MedusaResponse
) {
  const owner = resolveWishlistOwner(req)
  let guestTokenHash = owner.guestTokenHash

  if (!owner.customerId && !owner.guestRawId) {
    const newGuestId = createNewGuestId()
    issueGuestWishlistCookie(req, res, newGuestId)
    guestTokenHash = hashGuestToken(newGuestId)
  }

  const { product_id, variant_id, metadata } = req.validatedBody
  const salesChannelId = (
    req as { publishable_key_context?: { sales_channel_ids?: string[] } }
  ).publishable_key_context?.sales_channel_ids?.[0]

  await addToWishlistWorkflow(req.scope).run({
    input: {
      customer_id: owner.customerId,
      guest_token_hash: owner.customerId ? null : guestTokenHash,
      sales_channel_id: salesChannelId ?? null,
      product_id,
      variant_id: variant_id ?? null,
      metadata: metadata ?? null,
    },
  })

  const wishlist = await readHydratedWishlist(req, {
    customerId: owner.customerId,
    guestTokenHash: owner.customerId ? null : guestTokenHash,
  })

  return res.status(200).json({ wishlist })
}
