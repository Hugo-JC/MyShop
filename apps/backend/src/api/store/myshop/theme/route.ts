import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { GetStoreThemeQuerySchema } from "../../mystore/middlewares"
import { GET as getMystoreTheme } from "../../mystore/theme/route"

export async function GET(
  req: AuthenticatedMedusaRequest<unknown, GetStoreThemeQuerySchema>,
  res: MedusaResponse
) {
  res.setHeader("Deprecation", "true")
  res.setHeader("Link", '</store/mystore/theme>; rel="successor-version"')
  return getMystoreTheme(req, res)
}
