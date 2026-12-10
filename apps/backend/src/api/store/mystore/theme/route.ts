import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { GetStoreThemeQuerySchema } from "../../myshop/middlewares"
import { GET as getMyshopTheme } from "../../myshop/theme/route"

export async function GET(
  req: MedusaRequest<unknown, GetStoreThemeQuerySchema>,
  res: MedusaResponse
) {
  return getMyshopTheme(req, res)
}
