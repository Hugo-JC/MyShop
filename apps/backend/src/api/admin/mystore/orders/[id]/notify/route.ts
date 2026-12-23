import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import type { OrderNotificationData } from "../../../../../../lib/notifications"
import { MYSHOP_MODULE } from "../../../../../../modules/myshop"
import MyshopModuleService from "../../../../../../modules/myshop/service"
import type { NotifyOrderSchema } from "../../../middlewares"

export async function POST(
  req: AuthenticatedMedusaRequest<NotifyOrderSchema>,
  res: MedusaResponse
) {
  const orderId = req.params.id
  const { channel, template, to } = req.validatedBody

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const notificationService = req.scope.resolve(Modules.NOTIFICATION)

  const { data: orders } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "display_id",
      "email",
      "total",
      "currency_code",
      "sales_channel_id",
      "shipping_address.first_name",
      "shipping_address.last_name",
      "shipping_address.phone",
      "payment_collections.payment_sessions.provider_id",
      "payment_collections.payment_sessions.data",
    ],
    filters: { id: orderId },
  })

  const order = orders?.[0] as unknown as
    | {
        id: string
        display_id?: number
        email?: string | null
        total?: number
        currency_code?: string
        sales_channel_id?: string | null
        shipping_address?: {
          first_name?: string | null
          last_name?: string | null
          phone?: string | null
        } | null
        payment_collections?: Array<{
          payment_sessions?: Array<{
            provider_id?: string
            data?: Record<string, unknown>
          }>
        }>
      }
    | undefined

  if (!order) {
    return res.status(404).json({ error: "Encomenda nao encontrada." })
  }

  const recipient =
    to?.trim() ||
    (channel === "whatsapp"
      ? order.shipping_address?.phone?.trim()
      : order.email?.trim())

  if (!recipient) {
    return res.status(400).json({
      error:
        channel === "whatsapp"
          ? "A encomenda nao possui numero de telefone/WhatsApp."
          : "A encomenda nao possui endereco de email.",
    })
  }

  const session = order.payment_collections?.[0]?.payment_sessions?.[0]
  const reference = session?.data?.reference as
    | { entity?: string; referenceNumber?: string }
    | undefined
  const customerName = [
    order.shipping_address?.first_name,
    order.shipping_address?.last_name,
  ]
    .filter(Boolean)
    .join(" ")
    .trim()

  let storeName = "MyShop"
  if (order.sales_channel_id) {
    const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
    const stores = await myshopService.listMyshopStores(
      { sales_channel_id: order.sales_channel_id },
      { take: 1 }
    )
    if (stores[0]?.name) {
      storeName = stores[0].name
    }
  }

  const payloadData: OrderNotificationData = {
    orderId: order.id,
    displayId: order.display_id,
    storeName,
    customerName: customerName || "Cliente",
    totalAmount: Number(order.total ?? 0),
    currencyCode: order.currency_code || "aoa",
    paymentMethod: session?.provider_id,
    referenceEntity: reference?.entity,
    referenceNumber: reference?.referenceNumber,
  }

  const sent = await notificationService.createNotifications({
    to: recipient,
    channel,
    template,
    data: payloadData,
  })

  return res.status(200).json({
    ok: true,
    channel,
    template,
    recipient,
    notification: sent,
  })
}