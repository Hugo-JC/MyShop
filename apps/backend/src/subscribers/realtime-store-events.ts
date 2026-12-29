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

async function resolveChannelToStoreMap(
  myshopService: MyshopModuleService,
  channelIds: string[]
): Promise<Map<string, string>> {
  const map = new Map<string, string>()
  const unique = Array.from(new Set(channelIds.filter(Boolean)))
  if (unique.length === 0) {
    return map
  }

  // Single batched lookup instead of N+1 queries inside loops
  const stores = await myshopService.listMyshopStores(
    { sales_channel_id: unique },
    { select: ["id", "sales_channel_id"], take: Math.max(unique.length, 20) }
  )
  for (const store of stores) {
    if (store.sales_channel_id && store.id) {
      map.set(store.sales_channel_id, store.id)
    }
  }
  return map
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

      const productRows = (products ?? []) as Array<{
        id?: string
        sales_channels?: Array<{ id?: string | null }> | null
      }>

      const exclusiveChannels = productRows
        .map((product) =>
          (product.sales_channels ?? [])
            .map((c) => c?.id)
            .filter((cid): cid is string => Boolean(cid))
        )
        .filter((channels) => channels.length === 1)
        .map((channels) => channels[0])

      const channelToStore = await resolveChannelToStoreMap(
        myshopService,
        exclusiveChannels
      )

      for (const product of productRows) {
        const channelIds = (product.sales_channels ?? [])
          .map((c) => c?.id)
          .filter((cid): cid is string => Boolean(cid))
        if (channelIds.length !== 1) continue
        const storeId = channelToStore.get(channelIds[0])
        if (storeId) {
          publishStoreEvent({
            storeId,
            type: eventType,
            entityId: product.id,
          })
        }
      }
      return
    }

    if (name.startsWith("product-variant.")) {
      const { data: variants } = await query.graph({
        entity: "product_variant",
        fields: ["id", "product_id", "product.sales_channels.id"],
        filters: { id: ids },
      })

      const variantRows = (variants ?? []) as Array<{
        id?: string
        product_id?: string | null
        product?: {
          sales_channels?: Array<{ id?: string | null }> | null
        } | null
      }>

      const channelIds = variantRows.flatMap((v) =>
        (v.product?.sales_channels ?? [])
          .map((c) => c?.id)
          .filter((cid): cid is string => Boolean(cid))
      )
      const channelToStore = await resolveChannelToStoreMap(myshopService, channelIds)
      const emitted = new Set<string>()

      for (const variant of variantRows) {
        const channels = (variant.product?.sales_channels ?? [])
          .map((c) => c?.id)
          .filter((cid): cid is string => Boolean(cid))
        if (channels.length !== 1) continue
        const storeId = channelToStore.get(channels[0])
        if (!storeId) continue
        const dedupeKey = `${storeId}:${variant.product_id ?? variant.id}`
        if (emitted.has(dedupeKey)) continue
        emitted.add(dedupeKey)
        publishStoreEvent({
          storeId,
          type: "product.updated",
          entityId: variant.product_id ?? variant.id,
        })
      }
      return
    }

    if (name === "inventory-level.updated") {
      const { data: levels } = await query.graph({
        entity: "inventory_level",
        fields: ["id", "inventory_item_id"],
        filters: { id: ids },
      })
      const inventoryItemIds = Array.from(
        new Set(
          (levels ?? [])
            .map((l) => (l as { inventory_item_id?: string | null }).inventory_item_id)
            .filter((itemId): itemId is string => Boolean(itemId))
        )
      )
      if (inventoryItemIds.length === 0) return

      const { data: variants } = await query.graph({
        entity: "product_variant",
        fields: ["id", "product_id", "product.sales_channels.id"],
        filters: { inventory_items: { inventory_item_id: inventoryItemIds } },
      })
      const variantRows = (variants ?? []) as Array<{
        id?: string
        product_id?: string | null
        product?: {
          sales_channels?: Array<{ id?: string | null }> | null
        } | null
      }>

      const channelIds = variantRows.flatMap((v) =>
        (v.product?.sales_channels ?? [])
          .map((c) => c?.id)
          .filter((cid): cid is string => Boolean(cid))
      )
      const channelToStore = await resolveChannelToStoreMap(myshopService, channelIds)
      const emitted = new Set<string>()

      for (const variant of variantRows) {
        const channels = (variant.product?.sales_channels ?? [])
          .map((c) => c?.id)
          .filter((cid): cid is string => Boolean(cid))
        if (channels.length !== 1) continue
        const storeId = channelToStore.get(channels[0])
        if (!storeId) continue
        const dedupeKey = `${storeId}:${variant.product_id ?? variant.id}`
        if (emitted.has(dedupeKey)) continue
        emitted.add(dedupeKey)
        publishStoreEvent({
          storeId,
          type: "inventory.updated",
          entityId: variant.product_id ?? variant.id,
        })
      }
      return
    }

    if (name === "order.placed" || name === "order.updated") {
      const { data: orders } = await query.graph({
        entity: "order",
        fields: ["id", "sales_channel_id"],
        filters: { id: ids },
      })

      const orderRows = (orders ?? []) as Array<{
        id?: string
        sales_channel_id?: string | null
      }>
      const channelIds = orderRows
        .map((o) => o.sales_channel_id)
        .filter((cid): cid is string => Boolean(cid))

      const channelToStore = await resolveChannelToStoreMap(myshopService, channelIds)

      for (const order of orderRows) {
        if (!order.sales_channel_id) continue
        const storeId = channelToStore.get(order.sales_channel_id)
        if (storeId) {
          publishStoreEvent({
            storeId,
            type: name,
            entityId: order.id,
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
    "product-variant.created",
    "product-variant.updated",
    "product-variant.deleted",
    "inventory-level.updated",
    "order.placed",
    "order.updated",
  ],
}
