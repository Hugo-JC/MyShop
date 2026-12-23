import { SubscriberArgs, type SubscriberConfig } from "@medusajs/framework"
import {
  ContainerRegistrationKeys,
  Modules,
} from "@medusajs/framework/utils"
import type { OrderNotificationData } from "../lib/notifications"
import { MYSHOP_MODULE } from "../modules/myshop"
import MyshopModuleService from "../modules/myshop/service"

type OrderEventPayload = {
  id?: string
}

export default async function orderNotificationsHandler({
  event: { name, data },
  container,
}: SubscriberArgs<OrderEventPayload>) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const orderId = data?.id
  if (!orderId) {
    return
  }

  try {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const notificationService = container.resolve(Modules.NOTIFICATION)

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
      return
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

    const template =
      name === "order.fulfillment_created" || name === "shipment.created"
        ? "shipment-created"
        : session?.provider_id?.includes("appypay-ref")
          ? "payment-reference"
          : "order-confirmation"

    let storeName = "MyShop"
    if (order.sales_channel_id) {
      const myshopService = container.resolve<MyshopModuleService>(MYSHOP_MODULE)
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

    const phone = order.shipping_address?.phone?.trim()
    if (phone) {
      await notificationService
        .createNotifications({
          to: phone,
          channel: "whatsapp",
          template,
          data: payloadData,
        })
        .catch((err) => {
          logger.warn(
            `WhatsApp dispatch notice for order ${order.id}: ${err instanceof Error ? err.message : String(err)}`
          )
        })
    }

    if (order.email) {
      await notificationService
        .createNotifications({
          to: order.email,
          channel: "email",
          template,
          data: payloadData,
        })
        .catch((err) => {
          logger.warn(
            `Email dispatch notice for order ${order.id}: ${err instanceof Error ? err.message : String(err)}`
          )
        })
    }

  } catch (error) {
    logger.warn(
      `Order notifications subscriber skipped for ${orderId}: ${error instanceof Error ? error.message : String(error)}`
    )
  }
}

export const config: SubscriberConfig = {
  event: [
    "order.placed",
    "order.fulfillment_created",
    "shipment.created",
    "payment.captured",
  ],
}