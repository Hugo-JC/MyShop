import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { getCachedJson, setCachedJson } from "../../../../lib/cache"
import { MYSHOP_MODULE } from "../../../../modules/myshop"
import MyshopModuleService from "../../../../modules/myshop/service"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const cacheKey = "mystore:themes:published"
  const cached = await getCachedJson<{ themes: unknown[]; count: number }>(
    cacheKey
  )
  if (cached) {
    res.setHeader(
      "Cache-Control",
      "public, max-age=120, stale-while-revalidate=300"
    )
    return res.status(200).json(cached)
  }

  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const releases = await myshopService.listThemeReleases({
    release_status: "published",
  })

  const payload = {
    themes: releases,
    count: releases.length,
  }
  await setCachedJson(cacheKey, payload, 300)
  res.setHeader(
    "Cache-Control",
    "public, max-age=120, stale-while-revalidate=300"
  )
  return res.status(200).json(payload)
}
