import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { GET as getMystoreThemes } from "../../mystore/themes/route"

export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  res.setHeader("Deprecation", "true")
  return getMystoreThemes(req, res)
}
