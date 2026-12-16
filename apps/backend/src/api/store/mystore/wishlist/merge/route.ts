import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import {
  clearGuestWishlistCookie,
  hashGuestToken,
  readVerifiedGuestId,
} from "../../../../../lib/security"
import {
  readHydratedWishlist,
  resolveWishlistOwner,
} from "../../../../../lib/wishlist-helper"
import mergeWishlistWorkflow from "../../../../../workflows/merge-wishlist"

export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const customerId = req.auth_context.actor_id
  const owner = resolveWishlistOwner(req)
  if (!owner.storeId || !owner.salesChannelId) {
    return res.status(404).json({
      type: "tenant_required",
      message: "Loja ativa obrigatoria para mesclar favoritos.",
    })
  }
  const guestRawId = readVerifiedGuestId(req, owner.storeId, owner.storeSlug)
  let mergedCount = 0

  if (guestRawId) {
    const { result } = await mergeWishlistWorkflow(req.scope).run({
      input: {
        customer_id: customerId,
        guest_token_hash: hashGuestToken(guestRawId),
        store_id: owner.storeId,
        sales_channel_id: owner.salesChannelId,
      },
    })
    mergedCount = result.merged_count
    clearGuestWishlistCookie(req, res, owner.storeSlug)
  }

  const wishlist = await readHydratedWishlist(req, {
    customerId,
    guestTokenHash: null,
    storeId: owner.storeId,
    salesChannelId: owner.salesChannelId,
  })

  return res.status(200).json({
    merged_count: mergedCount,
    wishlist,
  })
}
