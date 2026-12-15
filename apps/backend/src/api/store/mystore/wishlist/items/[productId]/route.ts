import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  readHydratedWishlist,
  resolveWishlistOwner,
} from "../../../../../../lib/wishlist-helper"
import removeFromWishlistWorkflow from "../../../../../../workflows/remove-from-wishlist"
import { RemoveWishlistItemQuerySchema } from "../../../middlewares"
import { resolveTenantContext } from "../../../../../../lib/tenant-resolution"

export async function DELETE(
  req: MedusaRequest<unknown, RemoveWishlistItemQuerySchema>,
  res: MedusaResponse
) {
  const tenant = await resolveTenantContext(
    req.scope,
    null,
    req.headers as Record<string, string | string[] | undefined>
  )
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
      store_id: tenant.id,
      product_id: productId,
      variant_id: req.validatedQuery?.variant_id ?? null,
    },
  })

  const wishlist = await readHydratedWishlist(req, {
    customerId: owner.customerId,
    guestTokenHash: owner.customerId ? null : owner.guestTokenHash,
    storeId: tenant.id,
    salesChannelId: tenant.sales_channel_id,
  })

  return res.status(200).json({ wishlist })
}
