import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { getCachedJson, setCachedJson } from "../../../../lib/cache"
import { clampPagination } from "../../../../lib/catalog-cache"
import { MYSHOP_MODULE } from "../../../../modules/myshop"
import MyshopModuleService from "../../../../modules/myshop/service"
import { ListThemesQuerySchema } from "../middlewares"

const ADMIN_THEMES_CACHE_TTL_SECONDS = 120

export async function GET(
  req: AuthenticatedMedusaRequest<unknown, ListThemesQuerySchema>,
  res: MedusaResponse
) {
  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const query = req.validatedQuery || {}
  const { release_status } = query
  const { limit, offset } = clampPagination(query.limit, query.offset, 100, 50)

  const cacheKey = `mystore:admin:themes:v1:${release_status ?? "all"}:${limit}:${offset}`
  const cached = await getCachedJson<{
    themes: unknown[]
    count: number
    limit: number
    offset: number
  }>(cacheKey)
  if (cached) {
    res.setHeader("X-Cache", "HIT")
    return res.status(200).json(cached)
  }

  const filters = release_status ? { release_status } : {}

  const [themes, count] = await myshopService.listAndCountThemeReleases(
    filters,
    {
      order: { theme_id: "ASC", version: "DESC" },
      take: limit,
      skip: offset,
    }
  )

  const payload = {
    themes,
    count,
    limit,
    offset,
  }

  await setCachedJson(cacheKey, payload, ADMIN_THEMES_CACHE_TTL_SECONDS)
  res.setHeader("X-Cache", "MISS")
  return res.status(200).json(payload)
}
