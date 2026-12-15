import {
  createWorkflow,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { addWishlistItemStep } from "./steps/add-wishlist-item"
import { ensureWishlistStep } from "./steps/ensure-wishlist"

export type AddToWishlistWorkflowInput = {
  customer_id?: string | null
  guest_token_hash?: string | null
  store_id?: string | null
  sales_channel_id?: string | null
  product_id: string
  variant_id?: string | null
  metadata?: Record<string, unknown> | null
}

export const addToWishlistWorkflow = createWorkflow(
  "add-to-wishlist",
  function (input: AddToWishlistWorkflowInput) {
    const wishlist = ensureWishlistStep({
      customer_id: input.customer_id,
      guest_token_hash: input.guest_token_hash,
      store_id: input.store_id,
      sales_channel_id: input.sales_channel_id,
    })

    const itemInput = transform({ wishlist, input }, (data) => ({
      wishlist_id: data.wishlist.id,
      product_id: data.input.product_id,
      variant_id: data.input.variant_id ?? null,
      sales_channel_id: data.input.sales_channel_id ?? null,
      metadata: data.input.metadata ?? null,
    }))

    const added = addWishlistItemStep(itemInput)

    return new WorkflowResponse({
      wishlist,
      item: added.item,
      created: added.created,
    })
  }
)

export default addToWishlistWorkflow
