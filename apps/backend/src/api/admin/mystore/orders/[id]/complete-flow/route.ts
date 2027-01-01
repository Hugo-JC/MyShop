import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { getAdminActorId, isStoreOwnedBy } from "../../../../../../lib/store-ownership"
import { MYSHOP_MODULE } from "../../../../../../modules/myshop"
import MyshopModuleService from "../../../../../../modules/myshop/service"
import { completeWhatsAppOrderWorkflow } from "../../../../../../workflows/complete-whatsapp-order"
import type { CompleteOrderFlowSchema } from "../../../middlewares"

export async function POST(
  req: AuthenticatedMedusaRequest<CompleteOrderFlowSchema>,
  res: MedusaResponse
) {
  const actorId = getAdminActorId(req)
  if (!actorId) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Sessao invalida.")
  }

  const orderId = typeof req.params.id === "string" ? req.params.id.trim() : ""
  if (!orderId || orderId.length > 128 || /[\s/\\]/.test(orderId)) {
    return res.status(400).json({ error: "Identificador de pedido invalido." })
  }
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: orders } = await query.graph({
    entity: "order",
    fields: ["id", "sales_channel_id"],
    filters: { id: orderId },
  })

  const order = orders?.[0] as
    | { id: string; sales_channel_id?: string | null }
    | undefined

  if (!order?.sales_channel_id) {
    return res.status(404).json({ error: "Pedido nao encontrado." })
  }

  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const [store] = await myshopService.listMyshopStores(
    { sales_channel_id: order.sales_channel_id, owner_user_id: actorId },
    { select: ["id", "name", "owner_user_id"], take: 1 }
  )

  if (!isStoreOwnedBy(store, actorId)) {
    return res.status(404).json({ error: "Pedido nao encontrado." })
  }

  const body = req.validatedBody || {}
  const { result } = await completeWhatsAppOrderWorkflow(req.scope).run({
    input: {
      order_id: order.id,
      store_id: store.id,
      store_name: store.name || "MyShop",
      actor_id: actorId,
      notify_customer: body.notify_customer ?? true,
      tracking_number: body.tracking_number ?? null,
      note: body.note ?? null,
    },
  })

  return res.status(200).json({
    ok: true,
    ...result,
    label: "Entregue e Pago",
  })
}
