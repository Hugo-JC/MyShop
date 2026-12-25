import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import {
  bumpCacheNamespaceVersion,
  deleteCachedKey,
  invalidateCachePrefix,
} from "../../lib/cache"
import { PUBLIC_DIRECTORY_CACHE_KEYS } from "../../lib/store-directory"
import {
  findDuplicateStoreName,
  normalizeStoreNameDisplay,
  validateStoreSlug,
} from "../../lib/tenant-slug"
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
    const cleanedName = normalizeStoreNameDisplay(input.name)
    if (cleanedName.length < 2) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "O nome da loja deve ter pelo menos 2 caracteres."
      )
    }

    const slugValidation = validateStoreSlug(input.slug, {
      strictLowercase: true,
    })
    if (!slugValidation.valid) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        slugValidation.reason
      )
    }

    const normalizedSlug = slugValidation.normalized
    const normalizedDomain = input.primary_domain.trim().toLowerCase()
    const myshopService = container.resolve<MyshopModuleService>(MYSHOP_MODULE)

    const allStores = await myshopService.listMyshopStores(
      {},
      { select: ["id", "name", "slug", "primary_domain"], take: 1000 }
    )

    const nameCollision = findDuplicateStoreName(cleanedName, allStores)
    if (nameCollision) {
      throw new MedusaError(
        MedusaError.Types.DUPLICATE_ERROR,
        `O nome de loja '${cleanedName}' ja esta em uso por '${nameCollision.name}'. Escolha outro nome para continuar.`
      )
    }

    if (allStores.some((s) => s.slug.toLowerCase() === normalizedSlug)) {
      throw new MedusaError(
        MedusaError.Types.DUPLICATE_ERROR,
        `Ja existe uma loja com o slug '${normalizedSlug}'.`
      )
    }

    if (
      allStores.some(
        (s) => s.primary_domain.toLowerCase() === normalizedDomain
      )
    ) {
      throw new MedusaError(
        MedusaError.Types.DUPLICATE_ERROR,
        `O dominio '${normalizedDomain}' ja esta em uso por outra loja.`
      )
    }

    const store = await myshopService.createMyshopStores({
      name: cleanedName,
      slug: normalizedSlug,
      status: "active",
      primary_domain: normalizedDomain,
      medusa_store_id: input.medusa_store_id ?? null,
      sales_channel_id: input.sales_channel_id ?? null,
      default_country_code: (input.default_country_code || "dk").toLowerCase(),
    })

    await Promise.all([
      bumpCacheNamespaceVersion("admin-stores"),
      invalidateCachePrefix("mystore:tenant-resolve:"),
      ...PUBLIC_DIRECTORY_CACHE_KEYS.map((key) => deleteCachedKey(key)),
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
      ...PUBLIC_DIRECTORY_CACHE_KEYS.map((key) => deleteCachedKey(key)),
    ])
  }
)
