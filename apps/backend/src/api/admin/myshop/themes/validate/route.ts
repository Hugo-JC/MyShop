import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ValidateThemeSchema } from "../../../mystore/middlewares"
import { POST as postMystoreValidate } from "../../../mystore/themes/validate/route"

export async function POST(
  req: AuthenticatedMedusaRequest<ValidateThemeSchema>,
  res: MedusaResponse
) {
  res.setHeader("Deprecation", "true")
  return postMystoreValidate(req, res)
}
