import {
  createWorkflow,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { removeWishlistItemStep } from "./steps/remove-wishlist-item"

export type RemoveFromWishlistWorkflowInput = {
  store_id?: string | null
  customer_id?: string | null
  guest_token_hash?: string | null
  store_id?: string | null
  product_id: string
  variant_id?: string | null
}

export const removeFromWishlistWorkflow = createWorkflow(
  "remove-from-wishlist",
  function (input: RemoveFromWishlistWorkflowInput) {
    const stepInput = transform({ input }, (data) => ({
      store_id: data.input.store_id ?? null,
      customer_id: data.input.customer_id,
      guest_token_hash: data.input.guest_token_hash,
      store_id: data.input.store_id,
      product_id: data.input.product_id,
      variant_id: data.input.variant_id ?? null,
    }))

    const removed = removeWishlistItemStep(stepInput)

    return new WorkflowResponse(removed)
  }
)

export default removeFromWishlistWorkflow
