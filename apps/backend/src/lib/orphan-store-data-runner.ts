import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { deleteProductsWorkflow } from "@medusajs/medusa/core-flows"
import { MYSHOP_MODULE } from "../modules/myshop"
import type MyshopModuleService from "../modules/myshop/service"
import { planOrphanStoreDataCleanup, type OrphanCleanupInput } from "./orphan-store-data"

export async function findOrphanStoreData(container: MedusaContainer) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const myshop = container.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const stores = await myshop.listMyshopStores({}, { select: ["id", "sales_channel_id"] })

  const graph = async (entity: string, fields: string[]) =>
    ((await query.graph({ entity, fields })).data ?? []) as any[]

  const input: OrphanCleanupInput = {
    storeIds: stores.map((s) => s.id),
    storeChannelIds: stores.map((s) => s.sales_channel_id).filter((id): id is string => Boolean(id)),
    products: await graph("product", ["id", "metadata", "sales_channels.id"]),
    tags: await graph("product_tag", ["id", "metadata", "products.id"]),
    types: await graph("product_type", ["id", "metadata", "products.id"]),
    collections: await graph("product_collection", ["id", "metadata", "products.id"]),
    categories: await graph("product_category", ["id", "metadata", "products.id"]),
    inventoryItems: await graph("inventory_item", ["id", "sku"]),
    inventoryLinks: await graph("product_variant_inventory_item", ["variant_id", "inventory_item_id"]),
  }
  return planOrphanStoreDataCleanup(input)
}

export async function deleteOrphanStoreData(
  container: MedusaContainer,
  plan: Awaited<ReturnType<typeof findOrphanStoreData>>
) {
  const product = container.resolve(Modules.PRODUCT)
  const inventory = container.resolve(Modules.INVENTORY)
  if (plan.product_ids.length) {
    await deleteProductsWorkflow(container).run({ input: { ids: plan.product_ids } })
  }
  // Inventory items of the deleted products lose their variant link now.
  const after = await findOrphanStoreData(container)
  const inventoryIds = Array.from(new Set([...plan.inventory_item_ids, ...after.inventory_item_ids]))
  if (inventoryIds.length) await inventory.deleteInventoryItems(inventoryIds)
  if (plan.tag_ids.length) await product.deleteProductTags(plan.tag_ids)
  if (plan.type_ids.length) await product.deleteProductTypes(plan.type_ids)
  if (plan.collection_ids.length) await product.deleteProductCollections(plan.collection_ids)
  for (const id of [...plan.category_ids].reverse()) {
    await product.deleteProductCategories([id]).catch(() => undefined)
  }
  return { ...plan, inventory_item_ids: inventoryIds }
}

