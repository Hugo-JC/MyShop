import type {
  AuthenticatedMedusaRequest,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { MYSHOP_MODULE } from "../../../../../../modules/myshop"
import type MyshopModuleService from "../../../../../../modules/myshop/service"
import { getAdminActorId } from "../../../../../../lib/store-ownership"
import type { MoveProductStoreSchema } from "../../../middlewares"

type OwnedStore = { id: string; name: string; slug: string; sales_channel_id?: string | null }

async function ownedStores(req: MedusaRequest, userId: string) {
  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
  return (await myshopService.listMyshopStores(
    { owner_user_id: userId },
    { select: ["id", "name", "slug", "sales_channel_id"], take: 500 }
  )) as OwnedStore[]
}

async function productChannelIds(req: MedusaRequest, productId: string) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "product",
    fields: ["id", "sales_channels.id"],
    filters: { id: productId },
  })
  const row = data?.[0] as { id?: string; sales_channels?: ({ id?: string } | null)[] } | undefined
  if (!row?.id) return null
  return (row.sales_channels ?? [])
    .map((c) => c?.id)
    .filter((id): id is string => Boolean(id))
}

/** Which of the admin's stores sell this product. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const userId = getAdminActorId(req)
  if (!userId) return res.status(401).json({ message: "Sessão inválida." })

  const stores = await ownedStores(req, userId)
  const channels = await productChannelIds(req, req.params.id)
  const owned = new Set(stores.map((s) => s.sales_channel_id).filter(Boolean))
  if (!channels || !channels.some((id) => owned.has(id))) {
    return res.status(404).json({ type: "not_found", message: "Produto nao encontrado." })
  }

  return res.status(200).json({
    stores: stores.map((s) => ({
      id: s.id,
      name: s.name,
      slug: s.slug,
      sells_product: Boolean(s.sales_channel_id && channels.includes(s.sales_channel_id)),
    })),
    shared_with_other_channels: channels.some((id) => !owned.has(id)),
  })
}

/**
 * Moves a product to one of the admin's stores: it is then sold only in that
 * store's channel. Products created before the multi-store fix landed in the
 * default channel; this is how they are given to the right store.
 */
export async function POST(
  req: AuthenticatedMedusaRequest<MoveProductStoreSchema>,
  res: MedusaResponse
) {
  const userId = getAdminActorId(req)
  if (!userId) return res.status(401).json({ message: "Sessão inválida." })

  const stores = await ownedStores(req, userId)
  const target = stores.find((s) => s.id === req.validatedBody.target_store_id)
  if (!target?.sales_channel_id) {
    return res.status(404).json({ type: "not_found", message: "Loja nao encontrada." })
  }

  const productId = req.params.id
  const channels = await productChannelIds(req, productId)
  const owned = new Set(stores.map((s) => s.sales_channel_id).filter(Boolean))
  // Only products sold exclusively in this admin's own channels can move.
  if (!channels || !channels.length || channels.some((id) => !owned.has(id))) {
    return res.status(404).json({ type: "not_found", message: "Produto nao encontrado." })
  }

  const link = req.scope.resolve(ContainerRegistrationKeys.LINK)
  const toDismiss = channels.filter((id) => id !== target.sales_channel_id)
  if (toDismiss.length) {
    await link.dismiss(
      toDismiss.map((sales_channel_id) => ({
        [Modules.PRODUCT]: { product_id: productId },
        [Modules.SALES_CHANNEL]: { sales_channel_id },
      }))
    )
  }
  if (!channels.includes(target.sales_channel_id)) {
    await link.create({
      [Modules.PRODUCT]: { product_id: productId },
      [Modules.SALES_CHANNEL]: { sales_channel_id: target.sales_channel_id },
    })
  }

  return res.status(200).json({ product_id: productId, store: target })
}
