import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  linkCustomersToStore,
  storeIdForChannel,
} from "../lib/admin-tenant-entities"

/** Links the customer of a new order to the store that sold it. */
export default async function customerStoreLinkHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id?: string }>) {
  const orderId = data?.id
  if (!orderId) return
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  try {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data: orders } = await query.graph({
      entity: "order",
      fields: ["id", "customer_id", "sales_channel_id"],
      filters: { id: orderId },
    })
    const order = orders?.[0] as
      | { customer_id?: string | null; sales_channel_id?: string | null }
      | undefined
    const storeId = await storeIdForChannel(container, order?.sales_channel_id)
    if (storeId && order?.customer_id) {
      await linkCustomersToStore(container, storeId, [order.customer_id])
    }
  } catch (error) {
    logger.warn(
      `[myshop] could not link customer of order ${orderId} to its store: ${
        (error as Error)?.message ?? error
      }`
    )
  }
}

export const config: SubscriberConfig = {
  event: "order.placed",
}
