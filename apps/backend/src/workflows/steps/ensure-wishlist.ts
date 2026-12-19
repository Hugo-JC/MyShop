import {
  ContainerRegistrationKeys,
  MedusaError,
  Modules,
} from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { invalidateWishlistOwnerCache } from "../../lib/wishlist-helper"
import { WISHLIST_MODULE } from "../../modules/wishlist"
import WishlistModuleService from "../../modules/wishlist/service"

export type EnsureWishlistInput = {
  customer_id?: string | null
  guest_token_hash?: string | null
  store_id?: string | null
  sales_channel_id?: string | null
}

type EnsureWishlistCompensation = {
  wishlistId: string
  customerId: string | null
  guestTokenHash: string | null
  created: boolean
}

export const ensureWishlistStep = createStep(
  "ensure-wishlist",
  async (input: EnsureWishlistInput, { container }) => {
    if (!input.customer_id && !input.guest_token_hash) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Identificador de cliente ou sessao de convidado obrigatorio"
      )
    }

    const wishlistService =
      container.resolve<WishlistModuleService>(WISHLIST_MODULE)

    const findExisting = async () => {
      const filters: Record<string, string> = input.customer_id
        ? { customer_id: input.customer_id }
        : { guest_token_hash: input.guest_token_hash! }
      if (input.store_id) {
        filters.store_id = input.store_id
      }
      const results = await wishlistService.listWishlists(filters, { take: 5 })
      return input.store_id
        ? results.filter((w) => w.store_id === input.store_id)
        : results.filter((w) => !w.store_id)
    }

    const existing = await findExisting()

    if (existing.length > 0) {
      const rollbackData: EnsureWishlistCompensation = {
        wishlistId: existing[0].id,
        customerId: null,
        guestTokenHash: null,
        created: false,
      }
      return new StepResponse(existing[0], rollbackData)
    }

    let created
    try {
      created = await wishlistService.createWishlists({
        customer_id: input.customer_id ?? null,
        guest_token_hash: input.customer_id
          ? null
          : (input.guest_token_hash ?? null),
        store_id: input.store_id ?? null,
        sales_channel_id: input.sales_channel_id ?? null,
        last_synced_at: new Date(),
      })
    } catch (error) {
      const concurrent = await findExisting()
      if (concurrent.length > 0) {
        return new StepResponse(concurrent[0], {
          wishlistId: concurrent[0].id,
          customerId: null,
          guestTokenHash: null,
          created: false,
        } as EnsureWishlistCompensation)
      }
      throw error
    }

    if (input.customer_id) {
      const link = container.resolve<{
        create: (input: Record<string, Record<string, string>>) => Promise<unknown>
        dismiss: (input: Record<string, Record<string, string>>) => Promise<unknown>
      }>(ContainerRegistrationKeys.LINK)
      await link.create({
        [WISHLIST_MODULE]: {
          wishlist_id: created.id,
        },
        [Modules.CUSTOMER]: {
          customer_id: input.customer_id,
        },
      })
    }

    await invalidateWishlistOwnerCache({
      storeId: input.store_id ?? null,
      customerId: input.customer_id ?? null,
      guestTokenHash: input.customer_id ? null : (input.guest_token_hash ?? null),
      wishlistId: created.id,
    })

    const rollbackData: EnsureWishlistCompensation = {
      wishlistId: created.id,
      customerId: input.customer_id ?? null,
      guestTokenHash: input.customer_id ? null : (input.guest_token_hash ?? null),
      created: true,
    }
    return new StepResponse(created, rollbackData)
  },
  async (rollbackData, { container }) => {
    if (!rollbackData || !rollbackData.created) {
      return
    }
    const wishlistService =
      container.resolve<WishlistModuleService>(WISHLIST_MODULE)
    if (rollbackData.customerId) {
      const link = container.resolve<{
        create: (input: Record<string, Record<string, string>>) => Promise<unknown>
        dismiss: (input: Record<string, Record<string, string>>) => Promise<unknown>
      }>(ContainerRegistrationKeys.LINK)
      await link.dismiss({
        [WISHLIST_MODULE]: {
          wishlist_id: rollbackData.wishlistId,
        },
        [Modules.CUSTOMER]: {
          customer_id: rollbackData.customerId,
        },
      })
    }
    await wishlistService.deleteWishlists(rollbackData.wishlistId)
    await invalidateWishlistOwnerCache({
      storeId: null,
      customerId: rollbackData.customerId,
      guestTokenHash: rollbackData.guestTokenHash,
      wishlistId: rollbackData.wishlistId,
    })
  }
)
