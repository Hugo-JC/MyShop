import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import {
  SectionInstance,
  ThemeSettings,
  ThemeValidationReport,
  validateMindshopTheme,
} from "../../lib/theme-guardrails"

type ValidateThemeInput = {
  settings: unknown
  sections: unknown
}

export type ValidatedThemePayload = {
  settings: ThemeSettings
  sections: SectionInstance[]
  report: ThemeValidationReport
}

export const validateThemeStep = createStep(
  "validate-myshop-theme",
  async (input: ValidateThemeInput) => {
    const result = validateMindshopTheme(input.settings, input.sections)

    if (!result.valid || !result.settings || !result.sections) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Tema rejeitado pelas regras Mindshop: ${result.report.errors.join(" | ")}`
      )
    }

    return new StepResponse<ValidatedThemePayload>({
      settings: result.settings,
      sections: result.sections,
      report: result.report,
    })
  }
)
