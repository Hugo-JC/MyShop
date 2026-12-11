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

export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const customerId = req.auth_context.actor_id
  const guestRawId = readVerifiedGuestId(req)
  let mergedCount = 0

  if (guestRawId) {
    const salesChannelId =
      (
        req as {
          publishable_key_context?: { sales_channel_ids?: string[] }
        }
      ).publishable_key_context?.sales_channel_ids?.[0] ?? null

    const { result } = await mergeWishlistWorkflow(req.scope).run({
      input: {
        customer_id: customerId,
        guest_token_hash: hashGuestToken(guestRawId),
        sales_channel_id: salesChannelId,
      },
    })
    mergedCount = result.merged_count
    clearGuestWishlistCookie(req, res)
  }

  const wishlist = await readHydratedWishlist(req, {
    customerId,
    guestTokenHash: null,
  })

  return res.status(200).json({
    merged_count: mergedCount,
    wishlist,
  })
}
