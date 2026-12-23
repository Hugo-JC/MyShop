import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { publishThemeStep } from "./steps/publish-theme"

export type PublishThemeInput = {
  store_id: string
  published_by: string
  expected_revision?: number
}

export const publishThemeWorkflow = createWorkflow(
  "publish-theme",
  function (input: PublishThemeInput) {
    const result = publishThemeStep(input)
    return new WorkflowResponse(result)
  }
)

export default publishThemeWorkflow
