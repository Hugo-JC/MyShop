import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import {
  bumpCacheNamespaceVersion,
  invalidateCachePrefix,
} from "../../lib/cache"
import { MYSHOP_MODULE } from "../../modules/myshop"
import MyshopModuleService from "../../modules/myshop/service"
import { isValidTenantSlug } from "../../lib/tenant-slugs"

type CreateMyshopStoreInput = {
  name: string
  slug: string
  primary_domain: string
  medusa_store_id?: string | null
  sales_channel_id?: string | null
}

export const createMyshopStoreStep = createStep(
  "create-myshop-store",
  async (input: CreateMyshopStoreInput, { container }) => {
    const myshopService = container.resolve<MyshopModuleService>(MYSHOP_MODULE)

    if (!isValidTenantSlug(input.slug)) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Slug reservado ou invalido"
      )
    }

    const existing = await myshopService.listMyshopStores({ slug: input.slug })
    if (existing.length > 0) {
      throw new MedusaError(
        MedusaError.Types.DUPLICATE_ERROR,
        `Ja existe uma loja com o slug '${input.slug}'`
      )
    }

    if (input.sales_channel_id) {
      const channelAssignments = await myshopService.listMyshopStores(
        { sales_channel_id: input.sales_channel_id },
        { select: ["id"], take: 1 }
      )
      if (channelAssignments.length > 0) {
        throw new MedusaError(
          MedusaError.Types.DUPLICATE_ERROR,
          "O canal de vendas ja esta associado a outra loja"
        )
      }
    }

    const store = await myshopService.createMyshopStores({
      name: input.name,
      slug: input.slug,
      status: "active",
      primary_domain: input.primary_domain.toLowerCase(),
      medusa_store_id: input.medusa_store_id ?? null,
      sales_channel_id: input.sales_channel_id ?? null,
    })

    await Promise.all([
      bumpCacheNamespaceVersion("admin-stores"),
      invalidateCachePrefix("mystore:tenant-resolve:"),
    ])

    return new StepResponse(store, store.id)
  },
  async (storeId, { container }) => {
    if (!storeId) return
    const myshopService = container.resolve<MyshopModuleService>(MYSHOP_MODULE)
    await myshopService.deleteMyshopStores(storeId)
    await Promise.all([
      bumpCacheNamespaceVersion("admin-stores"),
      invalidateCachePrefix("mystore:tenant-resolve:"),
    ])
  }
)
