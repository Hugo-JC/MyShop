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
  if (!owner.storeId || !owner.salesChannelId) {
    return res.status(404).json({
      type: "tenant_required",
      message: "Loja ativa obrigatoria para gerenciar favoritos.",
    })
  }

  if (!owner.customerId && !owner.guestTokenHash) {
    return res.status(200).json({
      wishlist: {
        wishlist_id: null,
        store_id: owner.storeId,
        owner_type: "none",
        product_ids: [],
        items: [],
        count: 0,
      },
    })
  }

  await removeFromWishlistWorkflow(req.scope).run({
    input: {
      store_id: owner.storeId,
      customer_id: owner.customerId,
      guest_token_hash: owner.customerId ? null : owner.guestTokenHash,
      product_id: productId,
      variant_id: req.validatedQuery?.variant_id ?? null,
    },
  })

  const wishlist = await readHydratedWishlist(req, {
    customerId: owner.customerId,
    guestTokenHash: owner.customerId ? null : owner.guestTokenHash,
    storeId: owner.storeId,
    salesChannelId: owner.salesChannelId,
  })

  return res.status(200).json({ wishlist })
}
