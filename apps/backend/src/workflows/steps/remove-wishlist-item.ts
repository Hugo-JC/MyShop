import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { invalidateCachePrefix } from "../../lib/cache"
import { enqueueBackgroundJob } from "../../lib/queue"
import { WISHLIST_MODULE } from "../../modules/wishlist"
import WishlistModuleService from "../../modules/wishlist/service"

export type RemoveWishlistItemInput = {
  wishlist_id: string
  product_id: string
  variant_id?: string | null
}

type RemovedItemSnapshot = {
  wishlist_id: string
  product_id: string
  variant_id: string | null
  metadata: Record<string, unknown> | null
}

export const removeWishlistItemStep = createStep(
  "remove-wishlist-item",
  async (input: RemoveWishlistItemInput, { container }) => {
    const wishlistService =
      container.resolve<WishlistModuleService>(WISHLIST_MODULE)

    const items = await wishlistService.listWishlistItems({
      wishlist_id: input.wishlist_id,
      product_id: input.product_id,
    })

    const matching = input.variant_id
      ? items.filter((item) => item.variant_id === input.variant_id)
      : items

    if (matching.length === 0) {
      return new StepResponse(
        { removed_count: 0, product_id: input.product_id },
        [] as RemovedItemSnapshot[]
      )
    }

    const snapshots: RemovedItemSnapshot[] = matching.map((item) => ({
      wishlist_id: input.wishlist_id,
      product_id: item.product_id,
      variant_id: item.variant_id ?? null,
      metadata: (item.metadata as Record<string, unknown> | null) ?? null,
    }))

    const link = container.resolve(ContainerRegistrationKeys.LINK)
    await Promise.all(
      matching.map((item) =>
        link.dismiss({
          [WISHLIST_MODULE]: {
            wishlist_item_id: item.id,
          },
          [Modules.PRODUCT]: {
            product_id: item.product_id,
          },
        })
      )
    )

    await wishlistService.deleteWishlistItems(matching.map((item) => item.id))

    await wishlistService.updateWishlists({
      id: input.wishlist_id,
      last_synced_at: new Date(),
    })

    await invalidateCachePrefix(`mystore:wishlist:${input.wishlist_id}`)
    await enqueueBackgroundJob("wishlist-analytics", "wishlist.item_removed", {
      wishlist_id: input.wishlist_id,
      product_id: input.product_id,
      removed_count: matching.length,
    })

    return new StepResponse(
      { removed_count: matching.length, product_id: input.product_id },
      snapshots
    )
  },
  async (snapshots, { container }) => {
    if (!snapshots || snapshots.length === 0) {
      return
    }
    const wishlistService =
      container.resolve<WishlistModuleService>(WISHLIST_MODULE)
    const link = container.resolve(ContainerRegistrationKeys.LINK)

    for (const snap of snapshots) {
      const recreated = await wishlistService.createWishlistItems({
        wishlist_id: snap.wishlist_id,
        product_id: snap.product_id,
        variant_id: snap.variant_id,
        metadata: snap.metadata,
      })
      await link.create({
        [WISHLIST_MODULE]: {
          wishlist_item_id: recreated.id,
        },
        [Modules.PRODUCT]: {
          product_id: snap.product_id,
        },
      })
    }
  }
)
