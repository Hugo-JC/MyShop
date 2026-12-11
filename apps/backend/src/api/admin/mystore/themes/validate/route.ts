import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { validateMindshopTheme } from "../../../../../lib/theme-guardrails"
import { ValidateThemeSchema } from "../../middlewares"

export async function POST(
  req: AuthenticatedMedusaRequest<ValidateThemeSchema>,
  res: MedusaResponse
) {
  const { settings, sections } = req.validatedBody
  const result = validateMindshopTheme(settings, sections)

  return res.status(200).json({
    valid: result.valid,
    report: result.report,
  })
}
