import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { GET as getMystoreThemes } from "../../mystore/themes/route"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Deprecation", "true")
  res.setHeader("Link", '</store/mystore/themes>; rel="successor-version"')
  return getMystoreThemes(req, res)
}
