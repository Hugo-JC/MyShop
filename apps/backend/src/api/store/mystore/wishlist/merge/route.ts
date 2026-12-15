import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import {
  clearGuestWishlistCookie,
  hashGuestToken,
  readVerifiedGuestId,
} from "../../../../../lib/security"
import { readHydratedWishlist } from "../../../../../lib/wishlist-helper"
import mergeWishlistWorkflow from "../../../../../workflows/merge-wishlist"
import { resolveTenantContext } from "../../../../../lib/tenant-resolution"

export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const tenant = await resolveTenantContext(
    req.scope,
    null,
    req.headers as Record<string, string | string[] | undefined>
  )
  const customerId = req.auth_context.actor_id
  const guestRawId = readVerifiedGuestId(req)
  let mergedCount = 0

  if (guestRawId) {
    const { result } = await mergeWishlistWorkflow(req.scope).run({
      input: {
        customer_id: customerId,
        guest_token_hash: hashGuestToken(guestRawId),
        store_id: tenant.id,
        sales_channel_id: tenant.sales_channel_id,
      },
    })
    mergedCount = result.merged_count
    clearGuestWishlistCookie(req, res)
  }

  const wishlist = await readHydratedWishlist(req, {
    customerId,
    guestTokenHash: null,
    storeId: tenant.id,
    salesChannelId: tenant.sales_channel_id,
  })

  return res.status(200).json({
    merged_count: mergedCount,
    wishlist,
  })
}
