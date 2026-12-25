import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { getMarketplaceEntry } from "../../../../../lib/theme-marketplace-catalog"
import { getAdminActorId, isStoreOwnedBy } from "../../../../../lib/store-ownership"
import { MYSHOP_MODULE } from "../../../../../modules/myshop"
import MyshopModuleService from "../../../../../modules/myshop/service"
import switchStoreThemeWorkflow from "../../../../../workflows/switch-store-theme"
import { MarketplaceApplySchema } from "../../middlewares"

export async function POST(
  req: AuthenticatedMedusaRequest<MarketplaceApplySchema>,
  res: MedusaResponse
) {
  const {
    store_id: storeId,
    theme_id: themeId,
    theme_version: requestedVersion,
    publish_immediately: publishImmediately = true,
  } = req.validatedBody

  const actorId = getAdminActorId(req)
  if (!actorId) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Sessao invalida.")
  }
  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const [store] = await myshopService.listMyshopStores(
    { id: storeId, owner_user_id: actorId },
    { select: ["id", "owner_user_id"], take: 1 }
  )
  if (!isStoreOwnedBy(store, actorId)) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Loja nao encontrada.")
  }
  const releases = await myshopService.listThemeReleases(
    {
      theme_id: themeId,
      release_status: "published",
    },
    { order: { version: "DESC" }, take: 25 }
  )

  if (releases.length === 0) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Tema '${themeId}' não encontrado ou ainda não publicado no Marketplace.`
    )
  }

  let chosenVersion = releases[0].version
  if (requestedVersion) {
    const matched = releases.find((r) => r.version === requestedVersion)
    if (!matched) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Versao '${requestedVersion}' do tema '${themeId}' nao esta publicada.`
      )
    }
    chosenVersion = matched.version
  }
  const catalogEntry = getMarketplaceEntry(themeId)

  const { result } = await switchStoreThemeWorkflow(req.scope).run({
    input: {
      store_id: storeId,
      theme_id: themeId,
      theme_version: chosenVersion,
      publish_immediately: publishImmediately,
      published_by: `marketplace:${actorId}`,
    },
  })

  return res.status(200).json({
    ok: true,
    joined: true,
    store_id: storeId,
    theme_id: themeId,
    theme_version: chosenVersion,
    price_aoa: catalogEntry?.price_aoa ?? 0,
    creator_name: catalogEntry?.creator_name ?? "Hugo J.S Capolo",
    installation: result,
  })
}
