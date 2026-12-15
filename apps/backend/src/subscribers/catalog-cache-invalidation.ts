import { SubscriberArgs, type SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  bumpCacheNamespaceVersion,
  deleteCachedKey,
  invalidateCachePrefix,
} from "../lib/cache"
import { WISHLIST_MODULE } from "../modules/wishlist"
import WishlistModuleService from "../modules/wishlist/service"

type EventPayloadItem = {
  id?: string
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

export default async function catalogCacheInvalidationHandler({
  event: { name, data },
  container,
}: SubscriberArgs<EventPayloadItem | EventPayloadItem[]>) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  try {
    await bumpCacheNamespaceVersion("catalog")

    const ids = extractPayloadIds(data)
    if (ids.length === 0) {
      return
    }

    if (name.startsWith("region.")) {
      await Promise.all(
        ids.map((regionId) =>
          deleteCachedKey(`mystore:region-currency:${regionId}`)
        )
      )
      return
    }

    if (name === "product.updated" || name === "product.deleted") {
      const wishlistService =
        container.resolve<WishlistModuleService>(WISHLIST_MODULE)
      const affectedItems = await wishlistService.listWishlistItems(
        { product_id: ids },
        { select: ["id", "wishlist_id"] }
      )

      if (affectedItems.length === 0) {
        return
      }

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

      await Promise.all(
        wishlistIds.map((wishlistId) =>
          invalidateCachePrefix(`mystore:wishlist:v2:${wishlistId}:`)
        )
      )
    }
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
