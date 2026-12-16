import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { MYSHOP_MODULE } from "../../modules/myshop"
import MyshopModuleService from "../../modules/myshop/service"

type UpsertStorePrimaryDomainInput = {
  store_id: string
  hostname: string
}

type DomainCompensation =
  | { action: "created"; id: string }
  | { action: "updated"; id: string; hostname: string }

export const upsertStorePrimaryDomainStep = createStep(
  "upsert-store-primary-domain",
  async (input: UpsertStorePrimaryDomainInput, { container }) => {
    const myshopService = container.resolve<MyshopModuleService>(MYSHOP_MODULE)
    const primaryDomains = await myshopService.listStoreDomains({
      store_id: input.store_id,
      is_primary: true,
    })
    const existing = primaryDomains[0]

    if (existing) {
      const updated = await myshopService.updateStoreDomains({
        id: existing.id,
        hostname: input.hostname,
      })
      const compensation: DomainCompensation = {
        action: "updated",
        id: existing.id,
        hostname: existing.hostname,
      }
      return new StepResponse(updated, compensation)
    }

    const created = await myshopService.createStoreDomains({
      store_id: input.store_id,
      hostname: input.hostname,
      is_primary: true,
      verification_status: "verified",
    })

    const compensation: DomainCompensation = {
      action: "created",
      id: created.id,
    }

    return new StepResponse(created, compensation)
  },
  async (compensation: DomainCompensation | undefined, { container }) => {
    if (!compensation) return
    const myshopService = container.resolve<MyshopModuleService>(MYSHOP_MODULE)

    if (compensation.action === "created") {
      await myshopService.deleteStoreDomains(compensation.id)
      return
    }

    await myshopService.updateStoreDomains({
      id: compensation.id,
      hostname: compensation.hostname,
    })
  }
)
