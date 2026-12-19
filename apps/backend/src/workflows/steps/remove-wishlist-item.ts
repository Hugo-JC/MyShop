import {
  ContainerRegistrationKeys,
  MedusaError,
  Modules,
} from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { invalidateCachePrefix } from "../../lib/cache"
import { enqueueBackgroundJob } from "../../lib/queue"
import { WISHLIST_MODULE } from "../../modules/wishlist"
import WishlistModuleService from "../../modules/wishlist/service"

export type RemoveWishlistItemInput = {
  wishlist_id?: string | null
  store_id?: string | null
  customer_id?: string | null
  guest_token_hash?: string | null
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

    let wishlistId = input.wishlist_id ?? null
    if (!wishlistId) {
      if (!input.customer_id && !input.guest_token_hash) {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          "Identificador de cliente ou sessao de convidado obrigatorio"
        )
      }
      const filters: Record<string, string> = input.customer_id
        ? { customer_id: input.customer_id }
        : { guest_token_hash: input.guest_token_hash! }
      if (input.store_id) {
        filters.store_id = input.store_id
      }
      const existing = await wishlistService.listWishlists(filters)
      const matched = input.store_id
        ? existing.filter((w) => w.store_id === input.store_id)
        : existing.filter((w) => !w.store_id)
      if (matched.length === 0) {
        return new StepResponse(
          {
            wishlist_id: null as string | null,
            removed_count: 0,
            product_id: input.product_id,
          },
          [] as RemovedItemSnapshot[]
        )
      }
      wishlistId = matched[0].id
    }

    const items = await wishlistService.listWishlistItems({
      wishlist_id: wishlistId,
      product_id: input.product_id,
    })

    const matching = input.variant_id
      ? items.filter((item) => item.variant_id === input.variant_id)
      : items

    if (matching.length === 0) {
      return new StepResponse(
        {
          wishlist_id: wishlistId as string | null,
          removed_count: 0,
          product_id: input.product_id,
        },
        [] as RemovedItemSnapshot[]
      )
    }

    const snapshots: RemovedItemSnapshot[] = matching.map((item) => ({
      wishlist_id: wishlistId!,
      product_id: item.product_id,
      variant_id: item.variant_id ?? null,
      metadata: (item.metadata as Record<string, unknown> | null) ?? null,
    }))

    const link = container.resolve<{
      create: (input: Record<string, Record<string, string>>) => Promise<unknown>
      dismiss: (input: Record<string, Record<string, string>>) => Promise<unknown>
    }>(ContainerRegistrationKeys.LINK)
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
      id: wishlistId,
      last_synced_at: new Date(),
    })

    await invalidateCachePrefix(`mystore:wishlist:v2:${wishlistId}:`)
    await enqueueBackgroundJob("wishlist-analytics", "wishlist.item_removed", {
      wishlist_id: wishlistId,
      product_id: input.product_id,
      removed_count: matching.length,
    })

    return new StepResponse(
      {
        wishlist_id: wishlistId as string | null,
        removed_count: matching.length,
        product_id: input.product_id,
      },
      snapshots
    )
  },
  async (snapshots, { container }) => {
    if (!snapshots || snapshots.length === 0) {
      return
    }
    const wishlistService =
      container.resolve<WishlistModuleService>(WISHLIST_MODULE)
    const link = container.resolve<{
      create: (input: Record<string, Record<string, string>>) => Promise<unknown>
      dismiss: (input: Record<string, Record<string, string>>) => Promise<unknown>
    }>(ContainerRegistrationKeys.LINK)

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
    await invalidateCachePrefix(`mystore:wishlist:v2:${snapshots[0].wishlist_id}:`)
  }
)
