import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { invalidateCachePrefix } from "../../lib/cache"
import { MYSHOP_MODULE } from "../../modules/myshop"
import MyshopModuleService from "../../modules/myshop/service"

type CreateStoreDomainInput = {
  store_id: string
  hostname: string
}

export const createStoreDomainStep = createStep(
  "create-store-domain",
  async (input: CreateStoreDomainInput, { container }) => {
    const myshopService = container.resolve<MyshopModuleService>(MYSHOP_MODULE)

    const domain = await myshopService.createStoreDomains({
      store_id: input.store_id,
      hostname: input.hostname.toLowerCase(),
      is_primary: true,
      verification_status: "verified",
    })

    await invalidateCachePrefix("mystore:tenant-resolve:")

    return new StepResponse(domain, domain.id)
  },
  async (domainId, { container }) => {
    if (!domainId) return
    const myshopService = container.resolve<MyshopModuleService>(MYSHOP_MODULE)
    await myshopService.deleteStoreDomains(domainId)
    await invalidateCachePrefix("mystore:tenant-resolve:")
  }
)
