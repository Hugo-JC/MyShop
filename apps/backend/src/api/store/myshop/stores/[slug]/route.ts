import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { resolveTenantBySlug } from "../../../../../lib/tenant-resolution"
import { MYSHOP_MODULE } from "../../../../../modules/myshop"
import MyshopModuleService from "../../../../../modules/myshop/service"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { slug } = req.params
  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)

  const resolved = await resolveTenantBySlug(myshopService, slug)
  if (!resolved.ok) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, resolved.message)
  }

  return res.status(200).json({
    store: {
      id: resolved.store.id,
      name: resolved.store.name,
      slug: resolved.store.slug,
      status: resolved.store.status,
      sales_channel_id: resolved.store.sales_channel_id,
      default_country_code: resolved.store.default_country_code,
    },
    resolution_strategy: resolved.strategy,
  })
}
