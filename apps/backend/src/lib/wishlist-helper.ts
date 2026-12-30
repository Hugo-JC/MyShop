import {
  AuthenticatedMedusaRequest,
  MedusaRequest,
} from "@medusajs/framework/http"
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
import { TenantScopedRequest } from "./tenant-guard"
import { MYSHOP_MODULE } from "../modules/myshop"
import MyshopModuleService from "../modules/myshop/service"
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
  store_id?: string | null
  store_name?: string | null
  store_slug?: string | null
  product: WishlistProductSummary | null
}

export type HydratedWishlistPayload = {
  wishlist_id: string | null
  store_id: string | null
  owner_type: "customer" | "guest" | "none"
  scope?: "store" | "all"
  product_ids: string[]
  items: HydratedWishlistItem[]
  count: number
}

type CachedWishlistOwnerMapping = {
  wishlist_id: string | null
}

export function buildWishlistOwnerCacheKey(params: {
  storeId?: string | null
  customerId?: string | null
  guestTokenHash?: string | null
}): string | null {
  const storeScope = params.storeId?.trim() || "default"
  if (params.customerId) {
    return `mystore:wishlist-owner:v2:store:${storeScope}:customer:${params.customerId}`
  }
  if (params.guestTokenHash) {
    return `mystore:wishlist-owner:v2:store:${storeScope}:guest:${params.guestTokenHash}`
  }
  return null
}

export function buildHydratedWishlistCacheKey(params: {
  wishlistId: string
  storeId?: string | null
  salesChannelId?: string | null
}): string {
  const storeScope = params.storeId?.trim() || "default"
  const channelScope = params.salesChannelId?.trim() || "default"
  return `mystore:wishlist:v2:${params.wishlistId}:store:${storeScope}:sc:${channelScope}`
}

export async function assertWishlistProductForTenant(
  req: MedusaRequest,
  salesChannelId: string | null | undefined,
  productId: string,
  variantId?: string | null
): Promise<void> {
  if (!salesChannelId) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Produto ou variante nao disponivel nesta loja"
    )
  }

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "product",
    fields: ["id", "variants.id"],
    filters: {
      id: productId,
      status: "published",
      sales_channels: { id: salesChannelId },
    },
  })

  const product = data?.[0] as
    | { id: string; variants?: { id?: string | null }[] }
    | undefined

  if (!product) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Produto ou variante nao disponivel nesta loja"
    )
  }

  if (variantId) {
    const hasVariant = (product.variants ?? []).some(
      (variant) => variant?.id === variantId
    )
    if (!hasVariant) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Produto ou variante nao disponivel nesta loja"
      )
    }
  }
}

export async function invalidateWishlistOwnerCache(params: {
  storeId?: string | null
  customerId?: string | null
  guestTokenHash?: string | null
  wishlistId?: string | null
}): Promise<void> {
  const ownerKey = buildWishlistOwnerCacheKey({
    storeId: params.storeId,
    customerId: params.customerId,
    guestTokenHash: params.guestTokenHash,
  })

  const tasks: Promise<unknown>[] = []
  if (ownerKey) {
    tasks.push(deleteCachedKey(ownerKey))
  }
  if (params.wishlistId) {
    tasks.push(invalidateCachePrefix(`mystore:wishlist:v2:${params.wishlistId}:`))
  }

  await Promise.all(tasks)
}

export function resolveWishlistOwner(req: MedusaRequest): {
  customerId: string | null
  guestRawId: string | null
  guestTokenHash: string | null
  storeId: string | null
  storeSlug: string | null
  salesChannelId: string | null
} {
  const tenant = (req as TenantScopedRequest).myshop_tenant ?? null
  const authContext = (req as Partial<AuthenticatedMedusaRequest>).auth_context
  const customerId =
    authContext?.actor_id && authContext.actor_type === "customer"
      ? authContext.actor_id
      : authContext?.actor_id && !authContext.actor_type
        ? authContext.actor_id
        : null

  const guestRawId = readVerifiedGuestId(
    req,
    tenant?.id ?? null,
    tenant?.slug ?? null
  )
  const guestTokenHash = guestRawId ? hashGuestToken(guestRawId) : null

  const publishableChannelId =
    (
      req as {
        publishable_key_context?: { sales_channel_ids?: string[] }
      }
    ).publishable_key_context?.sales_channel_ids?.[0] ?? null

  return {
    customerId,
    guestRawId,
    guestTokenHash,
    storeId: tenant?.id ?? null,
    storeSlug: tenant?.slug ?? null,
    salesChannelId: tenant?.sales_channel_id ?? publishableChannelId,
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
  const resolved = resolveWishlistOwner(req)
  const customerId =
    ownerOverride && "customerId" in ownerOverride
      ? (ownerOverride.customerId ?? null)
      : resolved.customerId
  const guestTokenHash =
    ownerOverride && "guestTokenHash" in ownerOverride
      ? (ownerOverride.guestTokenHash ?? null)
      : resolved.guestTokenHash
  const storeId =
    ownerOverride && "storeId" in ownerOverride
      ? (ownerOverride.storeId ?? null)
      : resolved.storeId
  const salesChannelId =
    ownerOverride && "salesChannelId" in ownerOverride
      ? (ownerOverride.salesChannelId ?? null)
      : resolved.salesChannelId

  if (!customerId && !guestTokenHash) {
    return {
      wishlist_id: null,
      store_id: storeId,
      owner_type: "none",
      product_ids: [],
      items: [],
      count: 0,
    }
  }

  const ownerType = customerId ? "customer" : "guest"
  const ownerCacheKey = buildWishlistOwnerCacheKey({
    storeId,
    customerId,
    guestTokenHash,
  })

  let wishlistId: string | null = null
  if (ownerCacheKey) {
    const mapped = await getCachedJson<CachedWishlistOwnerMapping>(ownerCacheKey)
    if (mapped) {
      if (!mapped.wishlist_id) {
        return {
          wishlist_id: null,
          store_id: storeId,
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
    const ownerFilter = customerId
      ? { customer_id: customerId, ...(storeId ? { store_id: storeId } : {}) }
      : {
          guest_token_hash: guestTokenHash!,
          ...(storeId ? { store_id: storeId } : {}),
        }

    const lists = await wishlistService.listWishlists(ownerFilter, {
      select: ["id", "store_id"],
      take: 5,
    })

    const matched = storeId
      ? lists.find((l) => l.store_id === storeId)
      : lists.find((l) => !l.store_id) ?? lists[0]

    if (!matched) {
      if (ownerCacheKey) {
        await setCachedJson<CachedWishlistOwnerMapping>(
          ownerCacheKey,
          { wishlist_id: null },
          EMPTY_OWNER_CACHE_TTL_SECONDS
        )
      }
      return {
        wishlist_id: null,
        store_id: storeId,
        owner_type: ownerType,
        product_ids: [],
        items: [],
        count: 0,
      }
    }

    wishlistId = matched.id
    if (ownerCacheKey) {
      await setCachedJson<CachedWishlistOwnerMapping>(
        ownerCacheKey,
        { wishlist_id: wishlistId },
        OWNER_CACHE_TTL_SECONDS
      )
    }
  }

  const cacheKey = buildHydratedWishlistCacheKey({
    wishlistId,
    storeId,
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
      fields: ["id", "title", "handle", "thumbnail", "subtitle", "sales_channels.id"],
      filters: { id: uniqueProductIds },
    })

    for (const prod of (products ?? []) as (WishlistProductSummary & {
      sales_channels?: { id?: string | null }[]
    })[]) {
      if (salesChannelId) {
        const inChannel = (prod.sales_channels ?? []).some(
          (sc) => sc?.id === salesChannelId
        )
        if (!inChannel) {
          continue
        }
      }
      productMap.set(prod.id, {
        id: prod.id,
        title: prod.title,
        handle: prod.handle,
        thumbnail: prod.thumbnail ?? null,
        subtitle: prod.subtitle ?? null,
      })
    }
  }

  const scopedItems = salesChannelId
    ? items.filter((item) => productMap.has(item.product_id))
    : items

  const hydratedItems: HydratedWishlistItem[] = scopedItems.map((item) => ({
    id: item.id,
    product_id: item.product_id,
    variant_id: item.variant_id ?? null,
    metadata: (item.metadata as Record<string, unknown> | null) ?? null,
    product: productMap.get(item.product_id) ?? null,
  }))

  const payload: HydratedWishlistPayload = {
    wishlist_id: wishlistId,
    store_id: storeId,
    owner_type: ownerType,
    scope: "store",
    product_ids: Array.from(new Set(hydratedItems.map((i) => i.product_id))),
    items: hydratedItems,
    count: hydratedItems.length,
  }

  await setCachedJson(cacheKey, payload, HYDRATED_WISHLIST_TTL_SECONDS)
  return payload
}

export async function readGlobalCustomerWishlist(
  req: MedusaRequest,
  customerId: string
): Promise<HydratedWishlistPayload> {
  const wishlistService =
    req.scope.resolve<WishlistModuleService>(WISHLIST_MODULE)
  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)

  const lists = await wishlistService.listWishlists(
    { customer_id: customerId },
    {
      select: ["id", "store_id", "sales_channel_id"],
      take: 50,
    }
  )

  if (lists.length === 0) {
    return {
      wishlist_id: null,
      store_id: null,
      owner_type: "customer",
      scope: "all",
      product_ids: [],
      items: [],
      count: 0,
    }
  }

  const listById = new Map(lists.map((l) => [l.id, l]))
  const wishlistIds = lists.map((l) => l.id)
  const storeIds = Array.from(
    new Set(
      lists
        .map((l) => l.store_id)
        .filter((id): id is string => typeof id === "string" && id.length > 0)
    )
  )

  const storeMap = new Map<string, { name: string; slug: string }>()
  if (storeIds.length > 0) {
    const stores = await myshopService.listMyshopStores(
      { id: storeIds },
      { select: ["id", "name", "slug"], take: 50 }
    )
    for (const store of stores) {
      storeMap.set(store.id, { name: store.name, slug: store.slug })
    }
  }

  const items = await wishlistService.listWishlistItems({
    wishlist_id: wishlistIds,
  })

  if (items.length === 0) {
    return {
      wishlist_id: lists[0].id,
      store_id: null,
      owner_type: "customer",
      scope: "all",
      product_ids: [],
      items: [],
      count: 0,
    }
  }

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

  const seenKeys = new Set<string>()
  const hydratedItems: HydratedWishlistItem[] = []
  for (const item of items) {
    const parentList = listById.get(item.wishlist_id)
    const itemStoreId = parentList?.store_id ?? null
    const dedupeKey = `${itemStoreId ?? "global"}:${item.product_id}`
    if (seenKeys.has(dedupeKey)) {
      continue
    }
    seenKeys.add(dedupeKey)

    const storeMeta = itemStoreId ? storeMap.get(itemStoreId) : undefined
    const rawMeta = (item.metadata as Record<string, unknown> | null) ?? null
    const fallbackSlug =
      typeof rawMeta?.store_slug === "string" ? rawMeta.store_slug : null

    hydratedItems.push({
      id: item.id,
      product_id: item.product_id,
      variant_id: item.variant_id ?? null,
      metadata: rawMeta,
      store_id: itemStoreId,
      store_name: storeMeta?.name ?? null,
      store_slug: storeMeta?.slug ?? fallbackSlug,
      product: productMap.get(item.product_id) ?? null,
    })
  }

  return {
    wishlist_id: lists[0].id,
    store_id: null,
    owner_type: "customer",
    scope: "all",
    product_ids: Array.from(new Set(hydratedItems.map((i) => i.product_id))),
    items: hydratedItems,
    count: hydratedItems.length,
  }
}
