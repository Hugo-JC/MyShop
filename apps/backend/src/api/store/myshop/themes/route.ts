import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MYSHOP_MODULE } from "../../../../modules/myshop"
import MyshopModuleService from "../../../../modules/myshop/service"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)

  const releases = await myshopService.listThemeReleases({
    release_status: "published",
  })

  return res.status(200).json({
    themes: releases,
    count: releases.length,
  })
}
