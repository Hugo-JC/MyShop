import {
  createWorkflow,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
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
    const removed = removeWishlistItemStep({
      customer_id: input.customer_id,
      guest_token_hash: input.guest_token_hash,
      product_id: input.product_id,
      variant_id: input.variant_id ?? null,
    })

    return new WorkflowResponse(removed)
  }
)

export default removeFromWishlistWorkflow
