import {
  createWorkflow,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import {
  UpdateMyshopStoreInput,
  updateMyshopStoreStep,
} from "./steps/update-myshop-store"
import { upsertStorePrimaryDomainStep } from "./steps/upsert-store-primary-domain"

export type { UpdateMyshopStoreInput } from "./steps/update-myshop-store"

export const updateMyshopStoreWorkflow = createWorkflow(
  "update-myshop-store",
  function (input: UpdateMyshopStoreInput) {
    const store = updateMyshopStoreStep(input)

    when(input, (data) => Boolean(data.primary_domain)).then(() => {
      const domainInput = transform({ input }, (data) => ({
        store_id: data.input.store_id,
        hostname: data.input.primary_domain!,
      }))
      upsertStorePrimaryDomainStep(domainInput)
    })

    return new WorkflowResponse({ store })
  }
)

export default updateMyshopStoreWorkflow
