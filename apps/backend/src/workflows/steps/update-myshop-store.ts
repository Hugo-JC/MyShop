import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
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
    const updated = await myshopService.updateMyshopStores({
      id: input.store_id,
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.slug !== undefined ? { slug: input.slug } : {}),
      ...(input.primary_domain !== undefined
        ? { primary_domain: input.primary_domain }
        : {}),
      ...(input.default_country_code !== undefined
        ? { default_country_code: input.default_country_code }
        : {}),
    })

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
