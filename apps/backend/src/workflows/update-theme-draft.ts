import {
  createWorkflow,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { saveThemeDraftStep } from "./steps/save-theme-draft"
import { validateThemeStep } from "./steps/validate-theme"

export type UpdateThemeDraftInput = {
  store_id: string
  settings: unknown
  sections: unknown
}

export const updateThemeDraftWorkflow = createWorkflow(
  "update-myshop-theme-draft",
  function (input: UpdateThemeDraftInput) {
    const validated = validateThemeStep({
      settings: input.settings,
      sections: input.sections,
    })

    const saveInput = transform({ input, validated }, (data) => ({
      store_id: data.input.store_id,
      settings: data.validated.settings,
      sections: data.validated.sections,
      report: data.validated.report,
    }))

    const installation = saveThemeDraftStep(saveInput)

    return new WorkflowResponse({
      installation,
      report: validated.report,
    })
  }
)

export default updateThemeDraftWorkflow
