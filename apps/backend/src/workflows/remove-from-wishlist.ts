import {
  createWorkflow,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { ensureWishlistStep } from "./steps/ensure-wishlist"
import { removeWishlistItemStep } from "./steps/remove-wishlist-item"

export type RemoveFromWishlistWorkflowInput = {
  customer_id?: string | null
  guest_token_hash?: string | null
  product_id: string
  variant_id?: string | null
}

export const removeFromWishlistWorkflow = createWorkflow(
  "remove-from-wishlist",
  function (input: RemoveFromWishlistWorkflowInput) {
    const wishlist = ensureWishlistStep({
      customer_id: input.customer_id,
      guest_token_hash: input.guest_token_hash,
    })

    const removeInput = transform({ wishlist, input }, (data) => ({
      wishlist_id: data.wishlist.id,
      product_id: data.input.product_id,
      variant_id: data.input.variant_id ?? null,
    }))

    const removed = removeWishlistItemStep(removeInput)

    return new WorkflowResponse({
      wishlist_id: wishlist.id,
      removed_count: removed.removed_count,
      product_id: removed.product_id,
    })
  }
)

export default removeFromWishlistWorkflow
