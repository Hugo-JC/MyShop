import { SubscriberArgs, type SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { publishStoreEvent, type StoreEventType } from "../lib/realtime-events"
import { MYSHOP_MODULE } from "../modules/myshop"
import MyshopModuleService from "../modules/myshop/service"

type EventPayload = { id?: string }

function extractIds(data: unknown): string[] {
  const entries = Array.isArray(data) ? data : [data]
  return Array.from(
    new Set(
      entries
        .map((entry) => (entry as EventPayload | undefined)?.id)
        .filter((id): id is string => Boolean(id))
    )
  )
}

export default async function realtimeStoreEventsHandler({
  event: { name, data },
  container,
}: SubscriberArgs<EventPayload | EventPayload[]>) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const ids = extractIds(data)
  if (ids.length === 0) {
    return
  }

  try {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const myshopService = container.resolve<MyshopModuleService>(MYSHOP_MODULE)

    if (name.startsWith("product.")) {
      const eventType = name as StoreEventType
      const { data: products } = await query.graph({
        entity: "product",
        fields: ["id", "sales_channels.id"],
        filters: { id: ids },
      })

      for (const product of products ?? []) {
        const channelIds = (
          (product as { sales_channels?: Array<{ id?: string | null }> | null })
            .sales_channels ?? []
        )
          .map((c) => c?.id)
          .filter((cid): cid is string => Boolean(cid))

        if (channelIds.length !== 1) continue
        const [store] = await myshopService.listMyshopStores(
          { sales_channel_id: channelIds[0] },
          { select: ["id"], take: 1 }
        )
        if (store?.id) {
          publishStoreEvent({
            storeId: store.id,
            type: eventType,
            entityId: (product as { id?: string }).id,
          })
        }
      }
      return
    }

    if (name === "order.placed" || name === "order.updated") {
      const { data: orders } = await query.graph({
        entity: "order",
        fields: ["id", "sales_channel_id"],
        filters: { id: ids },
      })

      for (const order of orders ?? []) {
        const salesChannelId = (order as { sales_channel_id?: string | null })
          .sales_channel_id
        if (!salesChannelId) continue
        const [store] = await myshopService.listMyshopStores(
          { sales_channel_id: salesChannelId },
          { select: ["id"], take: 1 }
        )
        if (store?.id) {
          publishStoreEvent({
            storeId: store.id,
            type: name,
            entityId: (order as { id?: string }).id,
          })
        }
      }
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    logger.warn(`Realtime SSE subscriber warning for ${name}: ${message}`)
  }
}

export const config: SubscriberConfig = {
  event: [
    "product.created",
    "product.updated",
    "product.deleted",
    "order.placed",
    "order.updated",
  ],
}
