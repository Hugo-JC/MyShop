import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import {
  assertWishlistProductForTenant,
  readHydratedWishlist,
  resolveWishlistOwner,
} from "../../../../../lib/wishlist-helper"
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
  const owner = resolveWishlistOwner(req)
  if (!owner.storeId || !owner.salesChannelId) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Loja ativa e canal de vendas obrigatorios"
    )
  }

  const wishlist = await readHydratedWishlist(req, {
    customerId: req.auth_context.actor_id,
    guestTokenHash: null,
    storeId: owner.storeId,
    salesChannelId: owner.salesChannelId,
  })

  return res.status(200).json({ wishlist })
}

export async function POST(
  req: AuthenticatedMedusaRequest<AddWishlistItemSchema>,
  res: MedusaResponse
) {
  const customerId = req.auth_context.actor_id
  const owner = resolveWishlistOwner(req)
  if (!owner.storeId || !owner.salesChannelId) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Loja ativa e canal de vendas obrigatorios"
    )
  }

  const { product_id, variant_id, metadata } = req.validatedBody

  await assertWishlistProductForTenant(
    req,
    owner.salesChannelId,
    product_id,
    variant_id ?? null
  )

  await addToWishlistWorkflow(req.scope).run({
    input: {
      customer_id: customerId,
      guest_token_hash: null,
      store_id: owner.storeId,
      sales_channel_id: owner.salesChannelId,
      product_id,
      variant_id: variant_id ?? null,
      metadata: metadata ?? null,
    },
  })

  const wishlist = await readHydratedWishlist(req, {
    customerId,
    guestTokenHash: null,
    storeId: owner.storeId,
    salesChannelId: owner.salesChannelId,
  })

  return res.status(200).json({ wishlist })
}

export async function DELETE(
  req: AuthenticatedMedusaRequest<unknown, RemoveCustomerWishlistQuerySchema>,
  res: MedusaResponse
) {
  const customerId = req.auth_context.actor_id
  const owner = resolveWishlistOwner(req)
  if (!owner.storeId || !owner.salesChannelId) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Loja ativa e canal de vendas obrigatorios"
    )
  }

  const { product_id, variant_id } = req.validatedQuery

  await removeFromWishlistWorkflow(req.scope).run({
    input: {
      store_id: owner.storeId,
      customer_id: customerId,
      guest_token_hash: null,
      product_id,
      variant_id: variant_id ?? null,
    },
  })

  const wishlist = await readHydratedWishlist(req, {
    customerId,
    guestTokenHash: null,
    storeId: owner.storeId,
    salesChannelId: owner.salesChannelId,
  })

  return res.status(200).json({ wishlist })
}
