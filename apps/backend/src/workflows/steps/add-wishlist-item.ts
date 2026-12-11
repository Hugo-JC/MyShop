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

export type AddWishlistItemInput = {
  wishlist_id: string
  product_id: string
  variant_id?: string | null
  metadata?: Record<string, unknown> | null
}

type AddWishlistItemCompensation = {
  itemId: string
  productId: string
  created: boolean
}

export const addWishlistItemStep = createStep(
  "add-wishlist-item",
  async (input: AddWishlistItemInput, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data: products } = await query.graph({
      entity: "product",
      fields: ["id"],
      filters: { id: input.product_id },
    })

    if (!products || products.length === 0) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Produto '${input.product_id}' nao encontrado`
      )
    }

    const wishlistService =
      container.resolve<WishlistModuleService>(WISHLIST_MODULE)

    const existingItems = await wishlistService.listWishlistItems({
      wishlist_id: input.wishlist_id,
      product_id: input.product_id,
    })

    const targetVariant = input.variant_id ?? null
    const duplicate = existingItems.find(
      (item) => (item.variant_id ?? null) === targetVariant
    )

    if (duplicate) {
      const rollbackData: AddWishlistItemCompensation = {
        itemId: duplicate.id,
        productId: input.product_id,
        created: false,
      }
      return new StepResponse({ item: duplicate, created: false }, rollbackData)
    }

    const item = await wishlistService.createWishlistItems({
      wishlist_id: input.wishlist_id,
      product_id: input.product_id,
      variant_id: targetVariant,
      metadata: input.metadata ?? null,
    })

    const link = container.resolve(ContainerRegistrationKeys.LINK)
    await link.create({
      [WISHLIST_MODULE]: {
        wishlist_item_id: item.id,
      },
      [Modules.PRODUCT]: {
        product_id: input.product_id,
      },
    })

    await wishlistService.updateWishlists({
      id: input.wishlist_id,
      last_synced_at: new Date(),
    })

    await invalidateCachePrefix(`mystore:wishlist:${input.wishlist_id}`)
    await enqueueBackgroundJob("wishlist-analytics", "wishlist.item_added", {
      wishlist_id: input.wishlist_id,
      product_id: input.product_id,
      variant_id: targetVariant,
    })

    const rollbackData: AddWishlistItemCompensation = {
      itemId: item.id,
      productId: input.product_id,
      created: true,
    }
    return new StepResponse({ item, created: true }, rollbackData)
  },
  async (rollbackData, { container }) => {
    if (!rollbackData || !rollbackData.created) {
      return
    }
    const wishlistService =
      container.resolve<WishlistModuleService>(WISHLIST_MODULE)
    const link = container.resolve(ContainerRegistrationKeys.LINK)
    await link.dismiss({
      [WISHLIST_MODULE]: {
        wishlist_item_id: rollbackData.itemId,
      },
      [Modules.PRODUCT]: {
        product_id: rollbackData.productId,
      },
    })
    await wishlistService.deleteWishlistItems(rollbackData.itemId)
  }
)
