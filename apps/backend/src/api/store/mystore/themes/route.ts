import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { GET as getMyshopThemes } from "../../myshop/themes/route"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  return getMyshopThemes(req, res)
}
