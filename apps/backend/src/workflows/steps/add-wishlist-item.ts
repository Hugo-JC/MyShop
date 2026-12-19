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

const MAX_WISHLIST_ITEMS = 200

export type AddWishlistItemInput = {
  wishlist_id: string
  product_id: string
  variant_id?: string | null
  sales_channel_id?: string | null
  metadata?: Record<string, unknown> | null
}

type AddWishlistItemCompensation = {
  wishlistId: string
  itemId: string
  productId: string
  created: boolean
}

type ProductWithVariants = {
  id: string
  sales_channels?: { id?: string | null }[]
  variants?: { id: string }[]
}

export const addWishlistItemStep = createStep(
  "add-wishlist-item",
  async (input: AddWishlistItemInput, { container }) => {
    const query = container.resolve<{
      graph: (args: Record<string, unknown>) => Promise<{ data?: Array<ProductWithVariants & { status?: string }> }>
    }>(ContainerRegistrationKeys.QUERY)
    const { data: products } = await query.graph({
      entity: "product",
      fields: ["id", "status", "sales_channels.id", "variants.id"],
      filters: { id: input.product_id },
    })

    if (!products || products.length === 0) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Produto '${input.product_id}' nao encontrado`
      )
    }

    const product = products[0] as ProductWithVariants & { status?: string }
    if (!input.sales_channel_id) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Loja sem canal de vendas configurado para favoritos"
      )
    }

    const belongsToChannel = (product.sales_channels ?? []).some(
      (sc) => sc?.id === input.sales_channel_id
    )
    if (!belongsToChannel || (product.status && product.status !== "published")) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        `Produto '${input.product_id}' nao pertence a esta loja`
      )
    }

    const targetVariant = input.variant_id ?? null
    if (targetVariant) {
      const variantMatches = (product.variants ?? []).some(
        (variant) => variant.id === targetVariant
      )
      if (!variantMatches) {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          `Variante '${targetVariant}' nao pertence ao produto '${input.product_id}'`
        )
      }
    }

    const wishlistService =
      container.resolve<WishlistModuleService>(WISHLIST_MODULE)

    const allWishlistItems = await wishlistService.listWishlistItems({
      wishlist_id: input.wishlist_id,
    })

    const duplicate = allWishlistItems.find(
      (item) =>
        item.product_id === input.product_id &&
        (item.variant_id ?? null) === targetVariant
    )

    if (duplicate) {
      const rollbackData: AddWishlistItemCompensation = {
        wishlistId: input.wishlist_id,
        itemId: duplicate.id,
        productId: input.product_id,
        created: false,
      }
      return new StepResponse({ item: duplicate, created: false }, rollbackData)
    }

    if (allWishlistItems.length >= MAX_WISHLIST_ITEMS) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Limite maximo de ${MAX_WISHLIST_ITEMS} itens na lista de desejos atingido`
      )
    }

    const item = await wishlistService.createWishlistItems({
      wishlist_id: input.wishlist_id,
      product_id: input.product_id,
      variant_id: targetVariant,
      metadata: input.metadata ?? null,
    })

    const link = container.resolve<{
      create: (input: Record<string, Record<string, string>>) => Promise<unknown>
      dismiss: (input: Record<string, Record<string, string>>) => Promise<unknown>
    }>(ContainerRegistrationKeys.LINK)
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

    await invalidateCachePrefix(`mystore:wishlist:v2:${input.wishlist_id}:`)
    await enqueueBackgroundJob("wishlist-analytics", "wishlist.item_added", {
      wishlist_id: input.wishlist_id,
      product_id: input.product_id,
      variant_id: targetVariant,
    })

    const rollbackData: AddWishlistItemCompensation = {
      wishlistId: input.wishlist_id,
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
    const link = container.resolve<{
      create: (input: Record<string, Record<string, string>>) => Promise<unknown>
      dismiss: (input: Record<string, Record<string, string>>) => Promise<unknown>
    }>(ContainerRegistrationKeys.LINK)
    await link.dismiss({
      [WISHLIST_MODULE]: {
        wishlist_item_id: rollbackData.itemId,
      },
      [Modules.PRODUCT]: {
        product_id: rollbackData.productId,
      },
    })
    await wishlistService.deleteWishlistItems(rollbackData.itemId)
    await invalidateCachePrefix(
      `mystore:wishlist:v2:${rollbackData.wishlistId}:`
    )
  }
)