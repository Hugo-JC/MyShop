import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { readHydratedWishlist } from "../../../../lib/wishlist-helper"
import { resolveTenantContext } from "../../../../lib/tenant-resolution"
import { resolveWishlistOwner } from "../../../../lib/wishlist-helper"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const tenant = await resolveTenantContext(
    req.scope,
    null,
    req.headers as Record<string, string | string[] | undefined>
  )
  const owner = resolveWishlistOwner(req)
  const wishlist = await readHydratedWishlist(req, {
    customerId: owner.customerId,
    guestTokenHash: owner.guestTokenHash,
    storeId: tenant.id,
    salesChannelId: tenant.sales_channel_id,
  })
  return res.status(200).json({ wishlist })
}
