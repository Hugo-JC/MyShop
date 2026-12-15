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
import { resolveTenantContext } from "../../../../../lib/tenant-resolution"
import { assertWishlistProductForTenant } from "../../../../../lib/wishlist-helper"

export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const tenant = await resolveTenantContext(
    req.scope,
    null,
    req.headers as Record<string, string | string[] | undefined>
  )
  const wishlist = await readHydratedWishlist(req, {
    customerId: req.auth_context.actor_id,
    guestTokenHash: null,
    storeId: tenant.id,
    salesChannelId: tenant.sales_channel_id,
  })

  return res.status(200).json({ wishlist })
}

export async function POST(
  req: AuthenticatedMedusaRequest<AddWishlistItemSchema>,
  res: MedusaResponse
) {
  const tenant = await resolveTenantContext(
    req.scope,
    null,
    req.headers as Record<string, string | string[] | undefined>
  )
  const customerId = req.auth_context.actor_id
  const { product_id, variant_id, metadata } = req.validatedBody
  await assertWishlistProductForTenant(
    req,
    tenant.sales_channel_id,
    product_id,
    variant_id
  )

  await addToWishlistWorkflow(req.scope).run({
    input: {
      customer_id: customerId,
      guest_token_hash: null,
      store_id: tenant.id,
      sales_channel_id: tenant.sales_channel_id,
      product_id,
      variant_id: variant_id ?? null,
      metadata: metadata ?? null,
    },
  })

  const wishlist = await readHydratedWishlist(req, {
    customerId,
    guestTokenHash: null,
    storeId: tenant.id,
    salesChannelId: tenant.sales_channel_id,
  })

  return res.status(200).json({ wishlist })
}

export async function DELETE(
  req: AuthenticatedMedusaRequest<unknown, RemoveCustomerWishlistQuerySchema>,
  res: MedusaResponse
) {
  const tenant = await resolveTenantContext(
    req.scope,
    null,
    req.headers as Record<string, string | string[] | undefined>
  )
  const customerId = req.auth_context.actor_id
  const { product_id, variant_id } = req.validatedQuery

  await removeFromWishlistWorkflow(req.scope).run({
    input: {
      customer_id: customerId,
      guest_token_hash: null,
      store_id: tenant.id,
      product_id,
      variant_id: variant_id ?? null,
    },
  })

  const wishlist = await readHydratedWishlist(req, {
    customerId,
    guestTokenHash: null,
    storeId: tenant.id,
    salesChannelId: tenant.sales_channel_id,
  })

  return res.status(200).json({ wishlist })
}
