import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import {
  bumpCacheNamespaceVersion,
  deleteCachedKey,
  invalidateCachePrefix,
} from "../../lib/cache"
import { notifyStorefrontRevalidate } from "../../lib/storefront-revalidate"
import { PUBLIC_DIRECTORY_CACHE_KEYS } from "../../lib/store-directory"
import {
  findDuplicateStoreName,
  normalizeStoreNameDisplay,
  validateStoreSlug,
} from "../../lib/tenant-slug"
import { MYSHOP_MODULE } from "../../modules/myshop"
import MyshopModuleService from "../../modules/myshop/service"

export type UpdateMyshopStoreInput = {
  store_id: string
  name?: string
  slug?: string
  primary_domain?: string
  default_country_code?: string
}

type StoreCompensation = {
  id: string
  name?: string
  slug?: string
  primary_domain?: string
  default_country_code?: string
}

export const updateMyshopStoreStep = createStep(
  "update-myshop-store",
  async (input: UpdateMyshopStoreInput, { container }) => {
    const myshopService = container.resolve<MyshopModuleService>(MYSHOP_MODULE)
    const current = await myshopService.retrieveMyshopStore(input.store_id)

    const allStores = await myshopService.listMyshopStores(
      {},
      { select: ["id", "name", "slug", "primary_domain"], take: 1000 }
    )

    let cleanedName: string | undefined
    if (input.name !== undefined) {
      cleanedName = normalizeStoreNameDisplay(input.name)
      if (cleanedName.length < 2) {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          "O nome da loja deve ter pelo menos 2 caracteres."
        )
      }
      const nameCollision = findDuplicateStoreName(
        cleanedName,
        allStores,
        current.id
      )
      if (nameCollision) {
        throw new MedusaError(
          MedusaError.Types.DUPLICATE_ERROR,
          `O nome de loja '${cleanedName}' ja esta em uso por '${nameCollision.name}'. Escolha outro nome para continuar.`
        )
      }
    }

    let normalizedSlug: string | undefined
    if (input.slug !== undefined) {
      const slugCheck = validateStoreSlug(input.slug, {
        strictLowercase: true,
      })
      if (!slugCheck.valid) {
        throw new MedusaError(MedusaError.Types.INVALID_DATA, slugCheck.reason)
      }
      normalizedSlug = slugCheck.normalized
      if (
        allStores.some(
          (s) => s.id !== current.id && s.slug.toLowerCase() === normalizedSlug
        )
      ) {
        throw new MedusaError(
          MedusaError.Types.DUPLICATE_ERROR,
          `Ja existe uma loja com o slug '${normalizedSlug}'.`
        )
      }
    }

    const updated = await myshopService.updateMyshopStores({
      id: input.store_id,
      ...(cleanedName !== undefined ? { name: cleanedName } : {}),
      ...(normalizedSlug !== undefined ? { slug: normalizedSlug } : {}),
      ...(input.primary_domain !== undefined
        ? { primary_domain: input.primary_domain.trim().toLowerCase() }
        : {}),
      ...(input.default_country_code !== undefined
        ? { default_country_code: input.default_country_code.trim().toLowerCase() }
        : {}),
    })

    await Promise.all([
      invalidateCachePrefix("mystore:tenant-resolve:"),
      invalidateCachePrefix(`mystore:theme:${current.id}`),
      ...PUBLIC_DIRECTORY_CACHE_KEYS.map((key) => deleteCachedKey(key)),
      bumpCacheNamespaceVersion("admin-stores"),
      notifyStorefrontRevalidate({
        storeSlug: updated.slug,
        storeId: updated.id,
        salesChannelId: updated.sales_channel_id,
        reason: "store.updated",
      }),
    ])

    const previous: StoreCompensation = {
      id: current.id,
      ...(input.name !== undefined ? { name: current.name } : {}),
      ...(input.slug !== undefined ? { slug: current.slug } : {}),
      ...(input.primary_domain !== undefined
        ? { primary_domain: current.primary_domain }
        : {}),
      ...(input.default_country_code !== undefined
        ? { default_country_code: current.default_country_code }
        : {}),
    }

    return new StepResponse(updated, previous)
  },
  async (previous, { container }) => {
    if (!previous) return
    const myshopService = container.resolve<MyshopModuleService>(MYSHOP_MODULE)
    await myshopService.updateMyshopStores(previous)
  }
)
