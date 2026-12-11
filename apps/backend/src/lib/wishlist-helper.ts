import { AuthenticatedMedusaRequest, MedusaRequest } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { getCachedJson, setCachedJson } from "./cache"
import { hashGuestToken, readVerifiedGuestId } from "./security"
import { WISHLIST_MODULE } from "../modules/wishlist"
import WishlistModuleService from "../modules/wishlist/service"

export type WishlistProductSummary = {
  id: string
  title: string
  handle: string
  thumbnail: string | null
  subtitle: string | null
}

export type HydratedWishlistItem = {
  id: string
  product_id: string
  variant_id: string | null
  metadata: Record<string, unknown> | null
  product: WishlistProductSummary | null
}

export type HydratedWishlistPayload = {
  wishlist_id: string | null
  owner_type: "customer" | "guest" | "none"
  product_ids: string[]
  items: HydratedWishlistItem[]
  count: number
}

export function resolveWishlistOwner(req: MedusaRequest): {
  customerId: string | null
  guestRawId: string | null
  guestTokenHash: string | null
} {
  const authContext = (
    req as Partial<AuthenticatedMedusaRequest>
  ).auth_context
  const customerId =
    authContext?.actor_id && authContext.actor_type === "customer"
      ? authContext.actor_id
      : authContext?.actor_id && !authContext.actor_type
        ? authContext.actor_id
        : null

  const guestRawId = readVerifiedGuestId(req)
  const guestTokenHash = guestRawId ? hashGuestToken(guestRawId) : null

  return { customerId, guestRawId, guestTokenHash }
}

export async function readHydratedWishlist(
  req: MedusaRequest,
  ownerOverride?: { customerId?: string | null; guestTokenHash?: string | null }
): Promise<HydratedWishlistPayload> {
  const owner = ownerOverride ?? resolveWishlistOwner(req)
  const customerId = owner.customerId ?? null
  const guestTokenHash = owner.guestTokenHash ?? null

  if (!customerId && !guestTokenHash) {
    return {
      wishlist_id: null,
      owner_type: "none",
      product_ids: [],
      items: [],
      count: 0,
    }
  }

  const wishlistService =
    req.scope.resolve<WishlistModuleService>(WISHLIST_MODULE)

  const lists = customerId
    ? await wishlistService.listWishlists({ customer_id: customerId })
    : await wishlistService.listWishlists({
        guest_token_hash: guestTokenHash!,
      })

  if (lists.length === 0) {
    return {
      wishlist_id: null,
      owner_type: customerId ? "customer" : "guest",
      product_ids: [],
      items: [],
      count: 0,
    }
  }

  const wishlist = lists[0]
  const cacheKey = `mystore:wishlist:${wishlist.id}`
  const cached = await getCachedJson<HydratedWishlistPayload>(cacheKey)
  if (cached) {
    return cached
  }

  const items = await wishlistService.listWishlistItems({
    wishlist_id: wishlist.id,
  })

  const uniqueProductIds = Array.from(
    new Set(items.map((item) => item.product_id))
  )

  const productMap = new Map<string, WishlistProductSummary>()
  if (uniqueProductIds.length > 0) {
    const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
    const { data: products } = await query.graph({
      entity: "product",
      fields: ["id", "title", "handle", "thumbnail", "subtitle"],
      filters: { id: uniqueProductIds },
    })

    for (const prod of (products ?? []) as WishlistProductSummary[]) {
      productMap.set(prod.id, {
        id: prod.id,
        title: prod.title,
        handle: prod.handle,
        thumbnail: prod.thumbnail ?? null,
        subtitle: prod.subtitle ?? null,
      })
    }
  }

  const hydratedItems: HydratedWishlistItem[] = items.map((item) => ({
    id: item.id,
    product_id: item.product_id,
    variant_id: item.variant_id ?? null,
    metadata: (item.metadata as Record<string, unknown> | null) ?? null,
    product: productMap.get(item.product_id) ?? null,
  }))

  const payload: HydratedWishlistPayload = {
    wishlist_id: wishlist.id,
    owner_type: customerId ? "customer" : "guest",
    product_ids: uniqueProductIds,
    items: hydratedItems,
    count: hydratedItems.length,
  }

  await setCachedJson(cacheKey, payload, 60)
  return payload
}
