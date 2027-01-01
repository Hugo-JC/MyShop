import { SubscriberArgs, type SubscriberConfig } from "@medusajs/framework"
import {
  ContainerRegistrationKeys,
  Modules,
} from "@medusajs/framework/utils"
import { getCachedJson, setCachedJson } from "../lib/cache"
import { getBackendEnv } from "../lib/env"
import type { OrderNotificationData } from "../lib/notifications"
import {
  formatOrderMoney,
  resolveStoreWhatsAppAlertRecipients,
  type OrderLifecycleSnapshot,
} from "../lib/order-lifecycle"
import { publishStoreEvent } from "../lib/realtime-events"
import { dispatchDurableJob } from "../lib/trigger-jobs"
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
        "status",
        "payment_status",
        "fulfillment_status",
        "sales_channel_id",
        "metadata",
        "shipping_address.first_name",
        "shipping_address.last_name",
        "shipping_address.phone",
        "shipping_address.address_1",
        "shipping_address.city",
        "shipping_address.province",
        "items.id",
        "items.title",
        "items.quantity",
        "payment_collections.payment_sessions.provider_id",
        "payment_collections.payment_sessions.data",
      ],
      filters: { id: orderId },
    })

    const order = orders?.[0] as unknown as
      | (OrderLifecycleSnapshot & {
          email?: string | null
          sales_channel_id?: string | null
          payment_collections?: Array<{
            payment_sessions?: Array<{
              provider_id?: string
              data?: Record<string, unknown>
            }>
          }>
        })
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

    const addressText = [
      order.shipping_address?.address_1,
      order.shipping_address?.city,
      order.shipping_address?.province,
    ]
      .filter(Boolean)
      .join(", ")
      .trim()

    const template =
      name === "order.fulfillment_created" || name === "shipment.created"
        ? "shipment-created"
        : name === "order.completed"
          ? "order-completed"
          : "order-confirmation"

    let storeId: string | null = null
    let storeName = "MyShop"
    let merchantAlertSettings: Record<string, unknown> | null = null

    if (order.sales_channel_id) {
      const myshopService = container.resolve<MyshopModuleService>(MYSHOP_MODULE)
      const stores = await myshopService.listMyshopStores(
        { sales_channel_id: order.sales_channel_id },
        { select: ["id", "name"], take: 1 }
      )
      if (stores[0]) {
        storeId = stores[0].id
        storeName = stores[0].name || "MyShop"
        const [installation] = await myshopService.listThemeInstallations(
          { store_id: storeId, status: "active" },
          { select: ["id", "settings_json"], take: 1 }
        )
        if (installation?.settings_json) {
          merchantAlertSettings = installation.settings_json as Record<string, unknown>
        }
      }
    }

    // Emit real-time admin alert event with deterministic ID so open tabs deduplicate repeats.
    if (storeId) {
      const eventType = name === "order.placed" ? "order.placed" : "order.updated"
      publishStoreEvent({
        id:
          name === "order.placed"
            ? `order-placed:${order.id}`
            : `order-updated:${order.id}:${name}`,
        storeId,
        type: eventType,
        entityId: order.id,
      })
    }

    const payloadData: OrderNotificationData = {
      orderId: order.id,
      displayId: order.display_id ?? undefined,
      storeName,
      customerName: customerName || "Cliente",
      totalAmount: Number(order.total ?? 0),
      currencyCode: order.currency_code || "aoa",
      paymentMethod: session?.provider_id,
      paymentStatus: order.payment_status ?? undefined,
      referenceEntity: reference?.entity,
      referenceNumber: reference?.referenceNumber,
      shippingAddressText: addressText || undefined,
    }

    // Customer notification
    const customerPhone = order.shipping_address?.phone?.trim()
    if (customerPhone) {
      await notificationService
        .createNotifications({
          to: customerPhone,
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

    if (order.email && !order.email.endsWith(".myshop.local")) {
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

    // Merchant new-order alert notification (WhatsApp + Email + durable job fallback)
    if (name === "order.placed") {
      const env = getBackendEnv()
      const autoAlertEnabled = merchantAlertSettings?.auto_alert_enabled !== false
      const alreadyNotified = order.metadata?.merchant_alert_dispatched === true
      const alertDedupeKey = `ms:v1:order-placed-alert:${order.id}`
      const recentlySent = alreadyNotified
        ? true
        : Boolean(await getCachedJson<boolean>(alertDedupeKey))
      if (autoAlertEnabled && !recentlySent) {
        await setCachedJson(alertDedupeKey, true, 3600)
        const recipients = resolveStoreWhatsAppAlertRecipients(
          merchantAlertSettings,
          env.WHATSAPP_DEFAULT_ORDER_PHONE
        )
        const alertEmail = recipients.email || env.WHATSAPP_ADMIN_ALERT_EMAIL || null

        if (recipients.phone) {
          await notificationService
            .createNotifications({
              to: recipients.phone,
              channel: "whatsapp",
              template: "merchant-new-order",
              data: payloadData,
            })
            .catch((err) => {
              logger.warn(
                `Merchant WhatsApp alert notice for order ${order.id}: ${err instanceof Error ? err.message : String(err)}`
              )
            })
        }

        if (alertEmail) {
          await notificationService
            .createNotifications({
              to: alertEmail,
              channel: "email",
              template: "merchant-new-order",
              data: payloadData,
            })
            .catch((err) => {
              logger.warn(
                `Merchant email alert notice for order ${order.id}: ${err instanceof Error ? err.message : String(err)}`
              )
            })
        }

        await dispatchDurableJob(
          "whatsapp-order-notify",
          {
            orderId: order.id,
            displayId: order.display_id ?? null,
            storeId,
            storeName,
            totalFormatted: formatOrderMoney(order.total, order.currency_code || "aoa"),
          },
          { idempotencyKey: `order-placed-alert-${order.id}` }
        ).catch(() => undefined)
      }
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
    "order.completed",
  ],
}
