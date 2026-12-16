import { SubscriberArgs, type SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  invalidateStoreCaches,
  syncMedusaStoreRecord,
} from "../lib/store-sync"
import { MYSHOP_MODULE } from "../modules/myshop"
import MyshopModuleService from "../modules/myshop/service"

type StoreEventPayload = {
  id?: string
}

function extractIds(data: unknown): string[] {
  const list = Array.isArray(data) ? data : [data]
  return Array.from(
    new Set(
      list
        .map((entry) => (entry as StoreEventPayload | undefined)?.id)
        .filter((id): id is string => Boolean(id))
    )
  )
}

export default async function storeSyncSubscriber({
  event: { name, data },
  container,
}: SubscriberArgs<StoreEventPayload | StoreEventPayload[]>) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const ids = extractIds(data)
  if (ids.length === 0) {
    return
  }

  try {
    if (name === "store.created" || name === "store.updated") {
      const query = container.resolve(ContainerRegistrationKeys.QUERY)
      const { data: stores } = await query.graph({
        entity: "store",
        fields: ["id", "name", "default_sales_channel_id"],
        filters: { id: ids },
      })

      for (const store of (stores ?? []) as {
        id: string
        name: string
        default_sales_channel_id?: string | null
      }[]) {
        await syncMedusaStoreRecord(container, store)
      }
      return
    }

    if (name === "sales-channel.updated" || name === "sales-channel.deleted") {
      const myshopService = container.resolve<MyshopModuleService>(MYSHOP_MODULE)
      const affected = await myshopService.listMyshopStores({
        sales_channel_id: ids,
      })
      for (const store of affected) {
        if (name === "sales-channel.deleted") {
          await myshopService.updateMyshopStores({
            id: store.id,
            sales_channel_id: null,
          })
        }
        await invalidateStoreCaches(store.id)
      }
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error)
    logger.warn(`[myshop] Store sync warning for ${name}: ${msg}`)
  }
}

export const config: SubscriberConfig = {
  event: [
    "store.created",
    "store.updated",
    "sales-channel.updated",
    "sales-channel.deleted",
  ],
}
