import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { invalidateCachePrefix } from "../../lib/cache"
import { enqueueBackgroundJob } from "../../lib/queue"
import { invalidateWishlistOwnerCache } from "../../lib/wishlist-helper"
import { WISHLIST_MODULE } from "../../modules/wishlist"
import WishlistModuleService from "../../modules/wishlist/service"

export type MergeGuestWishlistInput = {
  customer_wishlist_id: string
  guest_token_hash: string
  store_id?: string | null
}

type MergeCompensation = {
  createdItemIds: { id: string; product_id: string }[]
}

export const mergeGuestWishlistStep = createStep(
  "merge-guest-wishlist",
  async (input: MergeGuestWishlistInput, { container }) => {
    const wishlistService =
      container.resolve<WishlistModuleService>(WISHLIST_MODULE)

    const guestLists = await wishlistService.listWishlists({
      guest_token_hash: input.guest_token_hash,
      ...(input.store_id ? { store_id: input.store_id } : {}),
    })

    const scopedGuestLists = input.store_id
      ? guestLists.filter((w) => w.store_id === input.store_id)
      : guestLists.filter((w) => !w.store_id)

    if (scopedGuestLists.length === 0) {
      return new StepResponse(
        {
          merged_count: 0,
          customer_wishlist_id: input.customer_wishlist_id,
        },
        { createdItemIds: [] } as MergeCompensation
      )
    }

    const guestList = scopedGuestLists[0]
    const [guestItems, customerItems] = await Promise.all([
      wishlistService.listWishlistItems({ wishlist_id: guestList.id }),
      wishlistService.listWishlistItems({
        wishlist_id: input.customer_wishlist_id,
      }),
    ])

    const existingKeys = new Set(
      customerItems.map(
        (item) => `${item.product_id}:${item.variant_id ?? "default"}`
      )
    )

    const link = container.resolve<{
      create: (input: Record<string, Record<string, string>>) => Promise<unknown>
      dismiss: (input: Record<string, Record<string, string>>) => Promise<unknown>
    }>(ContainerRegistrationKeys.LINK)
    const createdItemIds: { id: string; product_id: string }[] = []

    for (const guestItem of guestItems) {
      const key = `${guestItem.product_id}:${guestItem.variant_id ?? "default"}`
      if (!existingKeys.has(key)) {
        existingKeys.add(key)
        const created = await wishlistService.createWishlistItems({
          wishlist_id: input.customer_wishlist_id,
          product_id: guestItem.product_id,
          variant_id: guestItem.variant_id ?? null,
          metadata:
            (guestItem.metadata as Record<string, unknown> | null) ?? null,
        })
        await link.create({
          [WISHLIST_MODULE]: {
            wishlist_item_id: created.id,
          },
          [Modules.PRODUCT]: {
            product_id: guestItem.product_id,
          },
        })
        createdItemIds.push({
          id: created.id,
          product_id: guestItem.product_id,
        })
      }
    }

    if (guestItems.length > 0) {
      await Promise.all(
        guestItems.map((item) =>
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
      await wishlistService.deleteWishlistItems(guestItems.map((i) => i.id))
    }

    await wishlistService.deleteWishlists(guestList.id)
    await wishlistService.updateWishlists({
      id: input.customer_wishlist_id,
      last_synced_at: new Date(),
    })

    await Promise.all([
      invalidateCachePrefix(
        `mystore:wishlist:v2:${input.customer_wishlist_id}:`
      ),
      invalidateCachePrefix(`mystore:wishlist:v2:${guestList.id}:`),
      invalidateWishlistOwnerCache({
        storeId: input.store_id ?? null,
        guestTokenHash: input.guest_token_hash,
      }),
    ])

    await enqueueBackgroundJob("wishlist-analytics", "wishlist.guest_merged", {
      customer_wishlist_id: input.customer_wishlist_id,
      guest_wishlist_id: guestList.id,
      merged_count: createdItemIds.length,
    })

    return new StepResponse(
      {
        merged_count: createdItemIds.length,
        customer_wishlist_id: input.customer_wishlist_id,
      },
      { createdItemIds } as MergeCompensation
    )
  },
  async (compensation, { container }) => {
    if (!compensation || compensation.createdItemIds.length === 0) {
      return
    }
    const wishlistService =
      container.resolve<WishlistModuleService>(WISHLIST_MODULE)
    const link = container.resolve<{
      create: (input: Record<string, Record<string, string>>) => Promise<unknown>
      dismiss: (input: Record<string, Record<string, string>>) => Promise<unknown>
    }>(ContainerRegistrationKeys.LINK)

    await Promise.all(
      compensation.createdItemIds.map((entry) =>
        link.dismiss({
          [WISHLIST_MODULE]: {
            wishlist_item_id: entry.id,
          },
          [Modules.PRODUCT]: {
            product_id: entry.product_id,
          },
        })
      )
    )
    await wishlistService.deleteWishlistItems(
      compensation.createdItemIds.map((e) => e.id)
    )
  }
)
