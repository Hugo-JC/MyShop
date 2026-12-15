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
    issueGuestWishlistCookie(
      req,
      res,
      newGuestId,
      owner.storeId,
      owner.storeSlug
    )
    guestTokenHash = hashGuestToken(newGuestId)
  }

  const { product_id, variant_id, metadata } = req.validatedBody

  await addToWishlistWorkflow(req.scope).run({
    input: {
      customer_id: owner.customerId,
      guest_token_hash: owner.customerId ? null : guestTokenHash,
      store_id: owner.storeId,
      sales_channel_id: owner.salesChannelId,
      product_id,
      variant_id: variant_id ?? null,
      metadata: metadata ?? null,
    },
  })

  const wishlist = await readHydratedWishlist(req, {
    customerId: owner.customerId,
    guestTokenHash: owner.customerId ? null : guestTokenHash,
    storeId: owner.storeId,
    salesChannelId: owner.salesChannelId,
  })

  return res.status(200).json({ wishlist })
}
