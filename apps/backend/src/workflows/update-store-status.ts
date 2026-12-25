import { MedusaError } from "@medusajs/framework/utils"
import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import {
  bumpCacheNamespaceVersion,
  deleteCachedKey,
  invalidateCachePrefix,
} from "../lib/cache"
import { notifyStorefrontRevalidate } from "../lib/storefront-revalidate"
import { PUBLIC_DIRECTORY_CACHE_KEYS } from "../lib/store-directory"
import { MYSHOP_MODULE } from "../modules/myshop"
import MyshopModuleService from "../modules/myshop/service"

export type UpdateStoreStatusInput = {
  store_id: string
  status: "active" | "suspended"
}

const updateStoreStatusStep = createStep(
  "update-store-status",
  async (input: UpdateStoreStatusInput, { container }) => {
    const myshopService = container.resolve<MyshopModuleService>(MYSHOP_MODULE)

    const existing = await myshopService
      .retrieveMyshopStore(input.store_id)
      .catch(() => null)
    if (!existing) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Loja '${input.store_id}' nao encontrada`
      )
    }

    const updated = await myshopService.updateMyshopStores({
      id: existing.id,
      status: input.status,
    })

    await Promise.all([
      invalidateCachePrefix("mystore:tenant-resolve:"),
      invalidateCachePrefix(`mystore:theme:${existing.id}`),
      ...PUBLIC_DIRECTORY_CACHE_KEYS.map((key) => deleteCachedKey(key)),
      bumpCacheNamespaceVersion("admin-stores"),
      notifyStorefrontRevalidate({
        storeSlug: existing.slug,
        storeId: existing.id,
        salesChannelId: existing.sales_channel_id,
        reason: "store.status_updated",
      }),
    ])

    return new StepResponse(updated, {
      id: existing.id,
      previousStatus: existing.status,
    })
  },
  async (previous, { container }) => {
    if (!previous) return
    const myshopService = container.resolve<MyshopModuleService>(MYSHOP_MODULE)
    await myshopService.updateMyshopStores({
      id: previous.id,
      status: previous.previousStatus,
    })
    await Promise.all([
      invalidateCachePrefix("mystore:tenant-resolve:"),
      invalidateCachePrefix(`mystore:theme:${previous.id}`),
      ...PUBLIC_DIRECTORY_CACHE_KEYS.map((key) => deleteCachedKey(key)),
      bumpCacheNamespaceVersion("admin-stores"),
    ])
  }
)

export const updateStoreStatusWorkflow = createWorkflow(
  "update-store-status",
  function (input: UpdateStoreStatusInput) {
    const store = updateStoreStatusStep(input)
    return new WorkflowResponse({ store })
  }
)

export default updateStoreStatusWorkflow
