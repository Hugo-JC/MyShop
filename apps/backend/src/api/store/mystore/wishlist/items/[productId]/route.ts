import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  readHydratedWishlist,
  resolveWishlistOwner,
} from "../../../../../../lib/wishlist-helper"
import removeFromWishlistWorkflow from "../../../../../../workflows/remove-from-wishlist"
import { RemoveWishlistItemQuerySchema } from "../../../middlewares"

export async function DELETE(
  req: MedusaRequest<unknown, RemoveWishlistItemQuerySchema>,
  res: MedusaResponse
) {
  const { productId } = req.params
  const owner = resolveWishlistOwner(req)

  if (!owner.customerId && !owner.guestTokenHash) {
    return res.status(200).json({
      wishlist: {
        wishlist_id: null,
        owner_type: "none",
        product_ids: [],
        items: [],
        count: 0,
      },
    })
  }

  await removeFromWishlistWorkflow(req.scope).run({
    input: {
      customer_id: owner.customerId,
      guest_token_hash: owner.customerId ? null : owner.guestTokenHash,
      product_id: productId,
      variant_id: req.validatedQuery?.variant_id ?? null,
    },
  })

  const wishlist = await readHydratedWishlist(req, {
    customerId: owner.customerId,
    guestTokenHash: owner.customerId ? null : owner.guestTokenHash,
  })

  return res.status(200).json({ wishlist })
}
