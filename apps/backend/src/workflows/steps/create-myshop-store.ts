import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import {
  bumpCacheNamespaceVersion,
  deleteCachedKey,
  invalidateCachePrefix,
} from "../../lib/cache"
import { validateStoreSlug } from "../../lib/tenant-slug"
import { MYSHOP_MODULE } from "../../modules/myshop"
import MyshopModuleService from "../../modules/myshop/service"

type CreateMyshopStoreInput = {
  name: string
  slug: string
  primary_domain: string
  medusa_store_id?: string | null
  sales_channel_id?: string | null
  default_country_code?: string | null
}

export const createMyshopStoreStep = createStep(
  "create-myshop-store",
  async (input: CreateMyshopStoreInput, { container }) => {
    const slugValidation = validateStoreSlug(input.slug)
    if (!slugValidation.valid) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        slugValidation.reason
      )
    }

    const normalizedSlug = slugValidation.normalized
    const myshopService = container.resolve<MyshopModuleService>(MYSHOP_MODULE)

    const existing = await myshopService.listMyshopStores({
      slug: normalizedSlug,
    })
    if (existing.length > 0) {
      throw new MedusaError(
        MedusaError.Types.DUPLICATE_ERROR,
        `Ja existe uma loja com o slug '${normalizedSlug}'`
      )
    }

    const store = await myshopService.createMyshopStores({
      name: input.name,
      slug: normalizedSlug,
      status: "active",
      primary_domain: input.primary_domain.toLowerCase(),
      medusa_store_id: input.medusa_store_id ?? null,
      sales_channel_id: input.sales_channel_id ?? null,
      default_country_code: (input.default_country_code || "dk").toLowerCase(),
    })

    await Promise.all([
      bumpCacheNamespaceVersion("admin-stores"),
      invalidateCachePrefix("mystore:tenant-resolve:"),
      deleteCachedKey("myshop:store:public-directory"),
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
      deleteCachedKey("myshop:store:public-directory"),
    ])
  }
)
