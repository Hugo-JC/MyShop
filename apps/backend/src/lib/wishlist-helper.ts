import { AuthenticatedMedusaRequest, MedusaRequest } from "@medusajs/framework/http"
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import {
  deleteCachedKey,
  getCachedJson,
  invalidateCachePrefix,
  setCachedJson,
} from "./cache"
import { hashGuestToken, readVerifiedGuestId } from "./security"
import { WISHLIST_MODULE } from "../modules/wishlist"
import WishlistModuleService from "../modules/wishlist/service"

const OWNER_CACHE_TTL_SECONDS = 120
const EMPTY_OWNER_CACHE_TTL_SECONDS = 30
const HYDRATED_WISHLIST_TTL_SECONDS = 60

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

type CachedWishlistOwnerMapping = {
  wishlist_id: string | null
}

export function buildWishlistOwnerCacheKey(params: {
  customerId?: string | null
  guestTokenHash?: string | null
  storeId?: string | null
}): string | null {
  const storePrefix = params.storeId
    ? `store:${params.storeId}:`
    : "store:default:"
  if (params.customerId) {
    return `mystore:wishlist-owner:v2:${storePrefix}customer:${params.customerId}`
  }
  if (params.guestTokenHash) {
    return `mystore:wishlist-owner:v2:${storePrefix}guest:${params.guestTokenHash}`
  }
  return null
}

export function buildHydratedWishlistCacheKey(params: {
  wishlistId: string
  storeId: string
  salesChannelId: string
}): string {
  return `mystore:wishlist:v2:${params.wishlistId}:${params.storeId}:${params.salesChannelId}`
}

export async function invalidateWishlistOwnerCache(params: {
  customerId?: string | null
  guestTokenHash?: string | null
  storeId?: string | null
  wishlistId?: string | null
}): Promise<void> {
  const ownerKey = buildWishlistOwnerCacheKey({
    customerId: params.customerId,
    guestTokenHash: params.guestTokenHash,
    storeId: params.storeId,
  })

  const tasks: Promise<unknown>[] = []
  if (ownerKey) {
    tasks.push(deleteCachedKey(ownerKey))
  }
  if (params.wishlistId) {
    tasks.push(
      invalidateCachePrefix(`mystore:wishlist:v2:${params.wishlistId}:`)
    )
  }

  await Promise.all(tasks)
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

export async function assertWishlistProductForTenant(
  req: MedusaRequest,
  salesChannelId: string | null,
  productId: string,
  variantId?: string | null
): Promise<void> {
  if (!salesChannelId) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "A loja nao possui canal de vendas configurado"
    )
  }

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: products } = await query.graph({
    entity: "product",
    fields: ["id", "variants.id"],
    filters: {
      id: productId,
      status: "published",
      sales_channels: { id: salesChannelId },
    },
  })

  const product = (products ?? [])[0] as
    | { id: string; variants?: { id: string }[] }
    | undefined
  if (
    !product ||
    (variantId && !product.variants?.some(({ id }) => id === variantId))
  ) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Produto ou variante nao disponivel nesta loja"
    )
  }
}

export async function readHydratedWishlist(
  req: MedusaRequest,
  ownerOverride?: {
    customerId?: string | null
    guestTokenHash?: string | null
    storeId?: string | null
    salesChannelId?: string | null
  }
): Promise<HydratedWishlistPayload> {
  const owner = ownerOverride ?? resolveWishlistOwner(req)
  const customerId = owner.customerId ?? null
  const guestTokenHash = owner.guestTokenHash ?? null
  const storeId = ownerOverride?.storeId ?? null
  const salesChannelId = ownerOverride?.salesChannelId ?? null

  if (!customerId && !guestTokenHash) {
    return {
      wishlist_id: null,
      owner_type: "none",
      product_ids: [],
      items: [],
      count: 0,
    }
  }

  const ownerType = customerId ? "customer" : "guest"
  const ownerCacheKey = buildWishlistOwnerCacheKey({
    customerId,
    guestTokenHash,
    storeId,
  })

  let wishlistId: string | null = null
  if (ownerCacheKey) {
    const mapped = await getCachedJson<CachedWishlistOwnerMapping>(ownerCacheKey)
    if (mapped) {
      if (!mapped.wishlist_id) {
        return {
          wishlist_id: null,
          owner_type: ownerType,
          product_ids: [],
          items: [],
          count: 0,
        }
      }
      wishlistId = mapped.wishlist_id
    }
  }

  const wishlistService =
    req.scope.resolve<WishlistModuleService>(WISHLIST_MODULE)

  if (!wishlistId) {
    const lists = customerId
      ? await wishlistService.listWishlists(
          { customer_id: customerId, ...(storeId ? { store_id: storeId } : {}) },
          { select: ["id"], take: 1 }
        )
      : await wishlistService.listWishlists(
          {
            guest_token_hash: guestTokenHash!,
            ...(storeId ? { store_id: storeId } : {}),
          },
          { select: ["id"], take: 1 }
        )

    if (lists.length === 0) {
      if (ownerCacheKey) {
        await setCachedJson<CachedWishlistOwnerMapping>(
          ownerCacheKey,
          { wishlist_id: null },
          EMPTY_OWNER_CACHE_TTL_SECONDS
        )
      }
      return {
        wishlist_id: null,
        owner_type: ownerType,
        product_ids: [],
        items: [],
        count: 0,
      }
    }

    wishlistId = lists[0].id
    if (ownerCacheKey) {
      await setCachedJson<CachedWishlistOwnerMapping>(
        ownerCacheKey,
        { wishlist_id: wishlistId },
        OWNER_CACHE_TTL_SECONDS
      )
    }
  }

  if (!salesChannelId) {
    return {
      wishlist_id: wishlistId,
      owner_type: ownerType,
      product_ids: [],
      items: [],
      count: 0,
    }
  }

  const cacheKey = buildHydratedWishlistCacheKey({
    wishlistId,
    storeId: storeId ?? "unscoped",
    salesChannelId,
  })
  const cached = await getCachedJson<HydratedWishlistPayload>(cacheKey)
  if (cached) {
    return cached
  }

  const items = await wishlistService.listWishlistItems({
    wishlist_id: wishlistId,
  })

  const uniqueProductIds: string[] = Array.from(
    new Set(items.map((item) => item.product_id))
  )

  const productMap = new Map<string, WishlistProductSummary>()
  if (uniqueProductIds.length > 0) {
    const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
    const { data: products } = await query.graph({
      entity: "product",
      fields: ["id", "title", "handle", "thumbnail", "subtitle"],
      filters: {
        id: uniqueProductIds,
        status: "published",
        sales_channels: { id: salesChannelId },
      },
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

  const hydratedItems: HydratedWishlistItem[] = items
    .filter((item) => productMap.has(item.product_id))
    .map((item) => ({
      id: item.id,
      product_id: item.product_id,
      variant_id: item.variant_id ?? null,
      metadata: (item.metadata as Record<string, unknown> | null) ?? null,
      product: productMap.get(item.product_id) ?? null,
    }))

  const tenantProductIds = Array.from(
    new Set(hydratedItems.map((item) => item.product_id))
  )

  const payload: HydratedWishlistPayload = {
    wishlist_id: wishlistId,
    owner_type: ownerType,
    product_ids: tenantProductIds,
    items: hydratedItems,
    count: hydratedItems.length,
  }

  await setCachedJson(cacheKey, payload, HYDRATED_WISHLIST_TTL_SECONDS)
  return payload
}
