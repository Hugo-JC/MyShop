import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MYSHOP_MODULE } from "../../../../modules/myshop"
import MyshopModuleService from "../../../../modules/myshop/service"

export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)

  const themes = await myshopService.listThemeReleases()

  return res.status(200).json({
    themes,
    count: themes.length,
  })
}
