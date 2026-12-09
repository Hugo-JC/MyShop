import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { rollbackThemeStep } from "./steps/rollback-theme"

export type RollbackThemeInput = {
  store_id: string
  publication_id: string
  published_by: string
}

export const rollbackThemeWorkflow = createWorkflow(
  "rollback-myshop-theme",
  function (input: RollbackThemeInput) {
    const result = rollbackThemeStep(input)
    return new WorkflowResponse(result)
  }
)

export default rollbackThemeWorkflow
