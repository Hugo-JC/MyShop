import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  buildThemeCacheControl,
  computeWeakEtag,
  matchesIfNoneMatch,
} from "../../../../../lib/cache-headers"
import { resolveTenantBySlug } from "../../../../../lib/tenant-resolution"
import { MYSHOP_MODULE } from "../../../../../modules/myshop"
import MyshopModuleService from "../../../../../modules/myshop/service"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { slug } = req.params
  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)

  const resolved = await resolveTenantBySlug(myshopService, slug, {
    scope: req.scope,
  })

  res.setHeader("Vary", "Host, x-myshop-tenant, x-mystore-tenant")
  res.setHeader("Cache-Control", buildThemeCacheControl(false))

  if (!resolved.ok) {
    const httpStatus = resolved.status === "suspended" ? 403 : 404
    return res.status(httpStatus).json({
      exists: false,
      status: resolved.status,
      message: resolved.message,
    })
  }

  const body = {
    exists: true,
    store: {
      id: resolved.store.id,
      name: resolved.store.name,
      slug: resolved.store.slug,
      status: resolved.store.status,
      sales_channel_id: resolved.store.sales_channel_id,
      default_country_code: resolved.store.default_country_code,
    },
    resolution_strategy: resolved.strategy,
  }

  const etag = computeWeakEtag([
    resolved.store.id,
    resolved.store.name,
    resolved.store.slug,
    resolved.store.status,
    resolved.store.default_country_code,
    resolved.store.sales_channel_id,
  ])
  res.setHeader("ETag", etag)

  if (matchesIfNoneMatch(req.headers["if-none-match"], etag)) {
    return res.status(304).end()
  }

  return res.status(200).json(body)
}
