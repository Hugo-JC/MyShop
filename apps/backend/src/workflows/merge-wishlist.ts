import {
  createWorkflow,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { ensureWishlistStep } from "./steps/ensure-wishlist"
import { mergeGuestWishlistStep } from "./steps/merge-guest-wishlist"

export type MergeWishlistWorkflowInput = {
  customer_id: string
  guest_token_hash: string
  store_id?: string | null
  sales_channel_id?: string | null
}

export const mergeWishlistWorkflow = createWorkflow(
  "merge-wishlist",
  function (input: MergeWishlistWorkflowInput) {
    const customerWishlist = ensureWishlistStep({
      customer_id: input.customer_id,
      store_id: input.store_id,
      sales_channel_id: input.sales_channel_id,
    })

    const mergeInput = transform({ customerWishlist, input }, (data) => ({
      customer_wishlist_id: data.customerWishlist.id,
      guest_token_hash: data.input.guest_token_hash,
      store_id: data.input.store_id ?? null,
    }))

    const merged = mergeGuestWishlistStep(mergeInput)

    return new WorkflowResponse(merged)
  }
)

export default mergeWishlistWorkflow
