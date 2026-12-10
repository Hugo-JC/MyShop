import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { GET as getAdminThemes } from "../../myshop/themes/route"

export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  return getAdminThemes(req, res)
}
