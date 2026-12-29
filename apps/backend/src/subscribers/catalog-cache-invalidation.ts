import { SubscriberArgs, type SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  bumpCacheNamespaceVersion,
  bumpStoreCatalogVersion,
  deleteCachedKey,
  invalidateCachePrefix,
} from "../lib/cache"
import { notifyStorefrontRevalidate } from "../lib/storefront-revalidate"
import { MYSHOP_MODULE } from "../modules/myshop"
import type MyshopModuleService from "../modules/myshop/service"
import { WISHLIST_MODULE } from "../modules/wishlist"
import WishlistModuleService from "../modules/wishlist/service"

type EventPayloadItem = {
  id?: string
}

type StoreTarget = {
  id: string
  slug: string
  sales_channel_id: string | null
}

function extractPayloadIds(data: unknown): string[] {
  const entries = Array.isArray(data) ? data : [data]
  return Array.from(
    new Set(
      entries
        .map((entry) => (entry as EventPayloadItem | undefined)?.id)
        .filter((id): id is string => Boolean(id))
    )
  )
}

async function resolveStoresByChannelIds(
  myshopService: MyshopModuleService,
  channelIds: string[]
): Promise<StoreTarget[]> {
  if (channelIds.length === 0) return []
  const unique = Array.from(new Set(channelIds))
  const stores = await myshopService.listMyshopStores(
    { sales_channel_id: unique },
    { select: ["id", "slug", "sales_channel_id"], take: Math.max(unique.length, 20) }
  )
  return stores.map((store) => ({
    id: store.id,
    slug: store.slug,
    sales_channel_id: store.sales_channel_id ?? null,
  }))
}

async function invalidateStoreTargets(
  targets: StoreTarget[],
  reason: string
): Promise<void> {
  if (targets.length === 0) return
  const seen = new Set<string>()
  const tasks: Promise<unknown>[] = []

  for (const target of targets) {
    if (seen.has(target.id)) continue
    seen.add(target.id)
    tasks.push(bumpStoreCatalogVersion(target.id))
    tasks.push(
      notifyStorefrontRevalidate({
        storeId: target.id,
        storeSlug: target.slug,
        salesChannelId: target.sales_channel_id,
        reason,
      })
    )
  }

  await Promise.allSettled(tasks)
}

export default async function catalogCacheInvalidationHandler({
  event: { name, data },
  container,
}: SubscriberArgs<EventPayloadItem | EventPayloadItem[]>) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  try {
    const ids = extractPayloadIds(data)

    if (name.startsWith("region.")) {
      await Promise.allSettled([
        ...ids.map((regionId) =>
          deleteCachedKey(`mystore:region-currency:${regionId}`)
        ),
        notifyStorefrontRevalidate({
          reason: name,
          purgeRegions: true,
          tags: ["regions:shared"],
        }),
      ])
      return
    }

    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const myshopService = container.resolve<MyshopModuleService>(MYSHOP_MODULE)

    // Store-scoped invalidation for products & variants: never nuke other stores' caches!
    if (name.startsWith("product.") && ids.length > 0) {
      const { data: products } = await query.graph({
        entity: "product",
        fields: ["id", "sales_channels.id"],
        filters: { id: ids },
      })
      const channelIds = (products ?? []).flatMap((product) =>
        (
          (product as { sales_channels?: Array<{ id?: string | null }> | null })
            .sales_channels ?? []
        )
          .map((channel) => channel?.id)
          .filter((cid): cid is string => Boolean(cid))
      )
      const targets = await resolveStoresByChannelIds(myshopService, channelIds)
      if (targets.length > 0) {
        await invalidateStoreTargets(targets, name)
      } else {
        await bumpCacheNamespaceVersion("catalog")
      }

      if (name === "product.updated" || name === "product.deleted") {
        const wishlistService =
          container.resolve<WishlistModuleService>(WISHLIST_MODULE)
        const affectedItems = await wishlistService.listWishlistItems(
          { product_id: ids },
          { select: ["id", "wishlist_id"] }
        )

        if (affectedItems.length > 0) {
          const wishlistIds = Array.from(
            new Set(
              affectedItems
                .map(
                  (item) => (item as { wishlist_id?: string | null }).wishlist_id
                )
                .filter((wishlistId): wishlistId is string => Boolean(wishlistId))
            )
          )

          if (name === "product.deleted") {
            await wishlistService.deleteWishlistItems(
              affectedItems.map((item) => item.id)
            )
          }

          await Promise.allSettled(
            wishlistIds.map((wishlistId) =>
              invalidateCachePrefix(`mystore:wishlist:v2:${wishlistId}:`)
            )
          )
        }
      }
      return
    }

    if (name.startsWith("product-variant.") && ids.length > 0) {
      const { data: variants } = await query.graph({
        entity: "product_variant",
        fields: ["id", "product.sales_channels.id"],
        filters: { id: ids },
      })
      const channelIds = (variants ?? []).flatMap((variant) =>
        (
          (
            variant as {
              product?: {
                sales_channels?: Array<{ id?: string | null }> | null
              } | null
            }
          ).product?.sales_channels ?? []
        )
          .map((channel) => channel?.id)
          .filter((cid): cid is string => Boolean(cid))
      )
      const targets = await resolveStoresByChannelIds(myshopService, channelIds)
      if (targets.length > 0) {
        await invalidateStoreTargets(targets, name)
        return
      }
    }

    if (name.startsWith("sales-channel.") && ids.length > 0) {
      const targets = await resolveStoresByChannelIds(myshopService, ids)
      if (targets.length > 0) {
        await invalidateStoreTargets(targets, name)
        return
      }
    }

    if (name === "inventory-level.updated" && ids.length > 0) {
      const { data: levels } = await query.graph({
        entity: "inventory_level",
        fields: ["id", "inventory_item_id"],
        filters: { id: ids },
      })
      const inventoryItemIds = Array.from(
        new Set(
          (levels ?? [])
            .map((l) => (l as { inventory_item_id?: string | null }).inventory_item_id)
            .filter((itemId): itemId is string => Boolean(itemId))
        )
      )
      if (inventoryItemIds.length > 0) {
        const { data: variants } = await query.graph({
          entity: "product_variant",
          fields: ["id", "product.sales_channels.id"],
          filters: { inventory_items: { inventory_item_id: inventoryItemIds } },
        })
        const channelIds = (variants ?? []).flatMap((variant) =>
          (
            (
              variant as {
                product?: {
                  sales_channels?: Array<{ id?: string | null }> | null
                } | null
              }
            ).product?.sales_channels ?? []
          )
            .map((channel) => channel?.id)
            .filter((cid): cid is string => Boolean(cid))
        )
        const targets = await resolveStoresByChannelIds(myshopService, channelIds)
        if (targets.length > 0) {
          await invalidateStoreTargets(targets, name)
          return
        }
      }
    }

    // Fallback for global catalog metadata (categories/tags/unscoped events)
    await bumpCacheNamespaceVersion("catalog")
    await notifyStorefrontRevalidate({
      reason: name,
      tags: ["categories:shared", "collections:shared"],
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    logger.warn(`Catalog cache invalidation warning for ${name}: ${message}`)
  }
}

export const config: SubscriberConfig = {
  event: [
    "product.created",
    "product.updated",
    "product.deleted",
    "product-variant.created",
    "product-variant.updated",
    "product-variant.deleted",
    "inventory-level.updated",
    "product-category.created",
    "product-category.updated",
    "product-category.deleted",
    "product-tag.created",
    "product-tag.updated",
    "product-tag.deleted",
    "region.created",
    "region.updated",
    "region.deleted",
    "sales-channel.updated",
    "sales-channel.deleted",
  ],
}
