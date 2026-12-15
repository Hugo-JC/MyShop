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
import { resolveTenantContext } from "../../../../../lib/tenant-resolution"
import { assertWishlistProductForTenant } from "../../../../../lib/wishlist-helper"

export async function POST(
  req: MedusaRequest<AddWishlistItemSchema>,
  res: MedusaResponse
) {
  const tenant = await resolveTenantContext(
    req.scope,
    null,
    req.headers as Record<string, string | string[] | undefined>
  )
  const owner = resolveWishlistOwner(req)
  let guestTokenHash = owner.guestTokenHash

  if (!owner.customerId && !owner.guestRawId) {
    const newGuestId = createNewGuestId()
    issueGuestWishlistCookie(req, res, newGuestId)
    guestTokenHash = hashGuestToken(newGuestId)
  }

  const { product_id, variant_id, metadata } = req.validatedBody
  await assertWishlistProductForTenant(
    req,
    tenant.sales_channel_id,
    product_id,
    variant_id
  )

  await addToWishlistWorkflow(req.scope).run({
    input: {
      customer_id: owner.customerId,
      guest_token_hash: owner.customerId ? null : guestTokenHash,
      store_id: tenant.id,
      sales_channel_id: tenant.sales_channel_id,
      product_id,
      variant_id: variant_id ?? null,
      metadata: metadata ?? null,
    },
  })

  const wishlist = await readHydratedWishlist(req, {
    customerId: owner.customerId,
    guestTokenHash: owner.customerId ? null : guestTokenHash,
    storeId: tenant.id,
    salesChannelId: tenant.sales_channel_id,
  })

  return res.status(200).json({ wishlist })
}
