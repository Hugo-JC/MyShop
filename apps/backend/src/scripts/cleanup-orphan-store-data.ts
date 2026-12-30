/**
 * Removes catalog data left behind by stores that no longer exist.
 *
 *   pnpm --filter @dtc/backend run store-data:cleanup          # dry run, lists what would go
 *   pnpm --filter @dtc/backend run store-data:cleanup -- apply # deletes it
 *
 * Older versions deleted a store without its tags, types, collections,
 * categories, products and inventory items. Those rows stay in the database,
 * hidden from every store, and keep their SKUs and names taken. This removes:
 * - products, tags, types, collections and categories stamped with the id of
 *   a store that was deleted (`metadata.myshop_store_id`);
 * - products sold only in sales channels of deleted stores;
 * - unstamped tags, types, collections and categories no product uses;
 * - inventory items no variant uses.
 * Data of existing stores and unstamped products are never touched.
 */
import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { deleteOrphanStoreData, findOrphanStoreData } from "../lib/orphan-store-data-runner"

export default async function cleanupOrphanStoreData({ container, args }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const apply = (args ?? []).includes("apply")
  const plan = await findOrphanStoreData(container)
  const summary = (p: typeof plan) =>
    `produtos ${p.product_ids.length}, etiquetas ${p.tag_ids.length}, tipos ${p.type_ids.length}, ` +
    `coleções ${p.collection_ids.length}, categorias ${p.category_ids.length}, itens de inventário ${p.inventory_item_ids.length}`

  if (!apply) {
    logger.info(`[store-data:cleanup] Dados órfãos encontrados — ${summary(plan)}`)
    logger.info("[store-data:cleanup] Nada foi apagado. Corre de novo com 'apply' para apagar.")
    return
  }
  const done = await deleteOrphanStoreData(container, plan)
  logger.info(`[store-data:cleanup] Apagado — ${summary(done)}`)
}
