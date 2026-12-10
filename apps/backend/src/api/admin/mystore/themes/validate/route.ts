import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ValidateThemeSchema } from "../../../myshop/middlewares"
import { POST as validateTheme } from "../../../myshop/themes/validate/route"

export async function POST(
  req: AuthenticatedMedusaRequest<ValidateThemeSchema>,
  res: MedusaResponse
) {
  return validateTheme(req, res)
}
