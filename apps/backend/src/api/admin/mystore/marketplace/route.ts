import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import {
  buildMarketplaceItems,
  MARKETPLACE_DEFAULT_CREATOR,
  PHASE_ONE_FREE_PRICE_AOA,
} from "../../../../lib/theme-marketplace-catalog"
import { MYSHOP_MODULE } from "../../../../modules/myshop"
import MyshopModuleService from "../../../../modules/myshop/service"
import { getAdminActorId } from "../../../../lib/store-ownership"

export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const storeId =
    typeof req.query?.store_id === "string" ? req.query.store_id.trim() : ""

  const [releases, stores] = await Promise.all([
    myshopService.listThemeReleases(
      { release_status: "published" },
      { order: { theme_id: "ASC", version: "DESC" }, take: 50 }
    ),
    myshopService.listMyshopStores(
      { owner_user_id: getAdminActorId(req) ?? "__no_owner__" },
      { order: { created_at: "DESC" }, take: 50 }
    ),
  ])
  const installations =
    stores.length > 0
      ? await myshopService.listThemeInstallations({
          store_id: stores.map((store) => store.id),
        })
      : []

  const installationByStoreId = new Map(
    installations.map((inst) => [inst.store_id, inst])
  )

  const requestedStore = storeId
    ? stores.find((store) => store.id === storeId)
    : undefined
  if (storeId && !requestedStore) {
    return res.status(404).json({
      type: "not_found",
      message: "Loja nao encontrada.",
    })
  }
  const targetStore = requestedStore ?? stores[0]
  const activeThemeId = targetStore
    ? installationByStoreId.get(targetStore.id)?.theme_id ?? null
    : null

  const items = buildMarketplaceItems(releases, activeThemeId)

  res.setHeader("Cache-Control", "private, no-store, max-age=0")
  return res.status(200).json({
    creator_default: MARKETPLACE_DEFAULT_CREATOR,
    billing_phase: "phase_1_free",
    phase_one_price_aoa: PHASE_ONE_FREE_PRICE_AOA,
    active_store_id: targetStore?.id ?? null,
    active_theme_id: activeThemeId,
    items,
    stores: stores.map((store) => {
      const inst = installationByStoreId.get(store.id) ?? null
      return {
        id: store.id,
        name: store.name,
        slug: store.slug,
        status: store.status,
        active_theme_id: inst?.theme_id ?? null,
        active_theme_version: inst?.theme_version ?? null,
        published_revision: inst?.published_revision ?? 0,
      }
    }),
  })
}
