import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { updateInventoryLevelsWorkflow } from "@medusajs/medusa/core-flows"
import { getDisplaySku } from "../../../../lib/product-sku"
import { publishStoreEvent } from "../../../../lib/realtime-events"
import {
  getAdminActorId,
  isStoreOwnedBy,
} from "../../../../lib/store-ownership"
import { resolveTenantBySlug } from "../../../../lib/tenant-resolution"
import { MYSHOP_MODULE } from "../../../../modules/myshop"
import MyshopModuleService from "../../../../modules/myshop/service"
import type {
  InventoryQuerySchema,
  UpdateStoreInventorySchema,
} from "../middlewares"

type ProductInventory = {
  sales_channels?: Array<{ id?: string | null }> | null
  variants?: Array<{
    inventory_items?: Array<{ inventory_item_id?: string | null }> | null
  }> | null
}

async function getStoreInventoryItemIds(
  req: AuthenticatedMedusaRequest,
  salesChannelId: string
): Promise<string[]> {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "product",
    fields: [
      "sales_channels.id",
      "variants.inventory_items.inventory_item_id",
    ],
    filters: { sales_channels: { id: salesChannelId } },
    pagination: { take: 10_000 },
  })

  return Array.from(
    new Set(
      ((data ?? []) as ProductInventory[])
        .filter((product) => {
          const channels = product.sales_channels ?? []
          return (
            channels.length === 1 && channels[0]?.id === salesChannelId
          )
        })
        .flatMap((product) => product.variants ?? [])
        .flatMap((variant) => variant.inventory_items ?? [])
        .map((item) => item.inventory_item_id)
        .filter((id): id is string => Boolean(id))
    )
  )
}

async function getOwnedStore(
  req: AuthenticatedMedusaRequest,
  storeId: string
) {
  const userId = getAdminActorId(req)
  if (!userId) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Sessão inválida.")
  }

  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const [store] = await myshopService.listMyshopStores(
    { id: storeId, owner_user_id: userId },
    {
      select: ["id", "slug", "owner_user_id", "sales_channel_id"],
      take: 1,
    }
  )
  if (!isStoreOwnedBy(store, userId)) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Loja nao encontrada.")
  }

  const tenant = await resolveTenantBySlug(myshopService, store.slug, {
    scope: req.scope,
  })
  if (!tenant.ok || tenant.store.id !== store.id) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      tenant.ok ? "Loja invalida." : tenant.message
    )
  }

  return store
}

export async function GET(
  req: AuthenticatedMedusaRequest<never, InventoryQuerySchema>,
  res: MedusaResponse
) {
  const store = await getOwnedStore(req, req.validatedQuery.store_id)
  if (!store.sales_channel_id) {
    return res.json({ inventory: [] })
  }

  const inventoryItemIds = await getStoreInventoryItemIds(
    req,
    store.sales_channel_id
  )
  if (inventoryItemIds.length === 0) {
    return res.json({ inventory: [] })
  }

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "inventory_item",
    fields: [
      "id",
      "sku",
      "title",
      "updated_at",
      "location_levels.id",
      "location_levels.location_id",
      "location_levels.stocked_quantity",
      "location_levels.reserved_quantity",
      "location_levels.incoming_quantity",
      "location_levels.available_quantity",
      "location_levels.stock_locations.name",
    ],
    filters: { id: inventoryItemIds },
    pagination: { take: 10_000 },
  })

  return res.json({
    inventory: ((data ?? []) as Array<{ sku?: string | null } & Record<string, unknown>>).map(
      (item) => ({
        ...item,
        sku: typeof item.sku === "string" ? getDisplaySku(item.sku) : item.sku,
      })
    ),
  })
}

export async function POST(
  req: AuthenticatedMedusaRequest<UpdateStoreInventorySchema>,
  res: MedusaResponse
) {
  const body = req.validatedBody
  const store = await getOwnedStore(req, body.store_id)
  if (!store.sales_channel_id) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "A loja nao possui canal de vendas configurado."
    )
  }

  const inventoryItemIds = await getStoreInventoryItemIds(
    req,
    store.sales_channel_id
  )
  if (!inventoryItemIds.includes(body.inventory_item_id)) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Este item de inventario nao pertence a loja."
    )
  }

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "inventory_item",
    fields: ["location_levels.location_id"],
    filters: { id: body.inventory_item_id },
  })
  const levels = (
    (data?.[0] as
      | { location_levels?: Array<{ location_id?: string | null }> }
      | undefined)?.location_levels ?? []
  )
  if (!levels.some((level) => level.location_id === body.location_id)) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "A localização nao pertence ao item de inventario."
    )
  }

  await updateInventoryLevelsWorkflow(req.scope).run({
    input: {
      updates: [
        {
          inventory_item_id: body.inventory_item_id,
          location_id: body.location_id,
          stocked_quantity: body.stocked_quantity,
        },
      ],
    },
  })

  publishStoreEvent({
    storeId: store.id,
    type: "inventory.updated",
    entityId: body.inventory_item_id,
  })

  return res.json({
    updated: true,
    store_id: store.id,
    inventory_item_id: body.inventory_item_id,
    location_id: body.location_id,
    stocked_quantity: body.stocked_quantity,
  })
}
