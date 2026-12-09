import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { publishThemeStep } from "./steps/publish-theme"

export type PublishThemeInput = {
  store_id: string
  published_by: string
}

export const publishThemeWorkflow = createWorkflow(
  "publish-myshop-theme",
  function (input: PublishThemeInput) {
    const result = publishThemeStep(input)
    return new WorkflowResponse(result)
  }
)

export default publishThemeWorkflow
