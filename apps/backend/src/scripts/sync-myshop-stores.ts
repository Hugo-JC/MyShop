import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  invalidateStoreCaches,
  syncAllStoresWithMedusa,
} from "../lib/store-sync"
import { MYSHOP_MODULE } from "../modules/myshop"
import MyshopModuleService from "../modules/myshop/service"

export default async function syncMyshopStores({
  container,
}: ExecArgs): Promise<void> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const summary = await syncAllStoresWithMedusa(container)
  const myshopService = container.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const capshopStores = await myshopService.listMyshopStores(
    { slug: "capshop" },
    { take: 1 }
  )

  const capshop = capshopStores[0]
  if (capshop && capshop.default_country_code !== "ao") {
    await myshopService.updateMyshopStores({
      id: capshop.id,
      default_country_code: "ao",
    })
    await invalidateStoreCaches(capshop.id)
  }

  logger.info(
    `[myshop] Store sync completed: ${summary.synced_count} stores, ` +
      `${summary.created_count} created, ${summary.updated_count} updated, ` +
      `${summary.channel_repaired_count} channels repaired`
  )
}
