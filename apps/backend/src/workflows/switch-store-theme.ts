import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { switchThemeStep } from "./steps/switch-theme"

export type SwitchStoreThemeInput = {
  store_id: string
  theme_id: string
  theme_version: string
  publish_immediately?: boolean
  published_by?: string
}

export const switchStoreThemeWorkflow = createWorkflow(
  "switch-myshop-store-theme",
  function (input: SwitchStoreThemeInput) {
    const installation = switchThemeStep(input)
    return new WorkflowResponse({ installation })
  }
)

export default switchStoreThemeWorkflow
