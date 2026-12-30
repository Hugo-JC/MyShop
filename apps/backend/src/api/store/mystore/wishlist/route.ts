import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { normalizeSafeHost } from "../../../../lib/security"
import { resolveTenantContext } from "../../../../lib/tenant-resolution"
import {
  readGlobalCustomerWishlist,
  readHydratedWishlist,
  resolveWishlistOwner,
} from "../../../../lib/wishlist-helper"
import { MYSHOP_MODULE } from "../../../../modules/myshop"
import MyshopModuleService from "../../../../modules/myshop/service"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const scopeParam =
    typeof req.query?.scope === "string"
      ? req.query.scope.trim().toLowerCase()
      : "store"
  const owner = resolveWishlistOwner(req)

  if (scopeParam === "all" && owner.customerId) {
    const wishlist = await readGlobalCustomerWishlist(req, owner.customerId)
    return res.status(200).json({ wishlist })
  }

  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const headerTenant = (
    req.headers["x-myshop-tenant"] || req.headers["x-mystore-tenant"]
  ) as string | undefined
  const queryTenant =
    typeof req.query?.tenant === "string" ? req.query.tenant : undefined
  const headerHost = normalizeSafeHost(
    (req.headers["x-forwarded-host"] as string | undefined) ||
      (req.headers.host as string | undefined)
  )
  const resolved = await resolveTenantContext(myshopService, {
    slug: queryTenant,
    headerSlug: headerTenant,
    host: headerHost,
    scope: req.scope,
  })

  if (!resolved.ok) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, resolved.message)
  }

  const tenant = resolved.store
  const wishlist = await readHydratedWishlist(req, {
    customerId: owner.customerId,
    guestTokenHash: owner.guestTokenHash,
    storeId: tenant.id,
    salesChannelId: tenant.sales_channel_id,
  })
  return res.status(200).json({ wishlist })
}
