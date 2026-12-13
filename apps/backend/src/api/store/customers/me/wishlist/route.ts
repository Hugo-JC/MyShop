import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { readHydratedWishlist } from "../../../../../lib/wishlist-helper"
import addToWishlistWorkflow from "../../../../../workflows/add-to-wishlist"
import removeFromWishlistWorkflow from "../../../../../workflows/remove-from-wishlist"
import {
  AddWishlistItemSchema,
  RemoveCustomerWishlistQuerySchema,
} from "../../../mystore/middlewares"

export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const wishlist = await readHydratedWishlist(req, {
    customerId: req.auth_context.actor_id,
    guestTokenHash: null,
  })

  return res.status(200).json({ wishlist })
}

export async function POST(
  req: AuthenticatedMedusaRequest<AddWishlistItemSchema>,
  res: MedusaResponse
) {
  const customerId = req.auth_context.actor_id
  const { product_id, variant_id, metadata } = req.validatedBody
  const salesChannelId = (
    req as { publishable_key_context?: { sales_channel_ids?: string[] } }
  ).publishable_key_context?.sales_channel_ids?.[0]

  await addToWishlistWorkflow(req.scope).run({
    input: {
      customer_id: customerId,
      guest_token_hash: null,
      sales_channel_id: salesChannelId ?? null,
      product_id,
      variant_id: variant_id ?? null,
      metadata: metadata ?? null,
    },
  })

  const wishlist = await readHydratedWishlist(req, {
    customerId,
    guestTokenHash: null,
  })

  return res.status(200).json({ wishlist })
}

export async function DELETE(
  req: AuthenticatedMedusaRequest<unknown, RemoveCustomerWishlistQuerySchema>,
  res: MedusaResponse
) {
  const customerId = req.auth_context.actor_id
  const { product_id, variant_id } = req.validatedQuery

  await removeFromWishlistWorkflow(req.scope).run({
    input: {
      customer_id: customerId,
      guest_token_hash: null,
      product_id,
      variant_id: variant_id ?? null,
    },
  })

  const wishlist = await readHydratedWishlist(req, {
    customerId,
    guestTokenHash: null,
  })

  return res.status(200).json({ wishlist })
}
