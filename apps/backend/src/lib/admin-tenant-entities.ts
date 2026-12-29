import type {
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import StoreCustomerLink from "../links/myshop-store-customer"
import StoreCustomerGroupLink from "../links/myshop-store-customer-group"
import { MYSHOP_MODULE } from "../modules/myshop"
import type MyshopModuleService from "../modules/myshop/service"
import {
  adminPathSegments,
  bodyOf,
  cloneQuery,
  forbidden,
  getAdminStoreContext,
  type GraphQuery,
  noActiveStore,
  notFound,
  orderChannel,
  setQueryObject,
} from "./admin-tenant-scope"
import { maskProductSkusInPayload } from "./product-sku"

/**
 * Store isolation for customers, customer groups, returns (and claims,
 * exchanges, order edits) and variants (and their inventory items and
 * reservations) on the core Medusa admin routes.
 *
 * - Customers and customer groups are tied to stores with module links
 *   (`links/myshop-store-customer*.ts`). Customers get linked when they
 *   register on a storefront, place an order or are created in the admin.
 * - Returns, claims, exchanges and order edits belong to the store of their
 *   order (its sales channel).
 * - Variants, inventory items and reservations belong to the store whose
 *   channel sells the product.
 *
 * Lists are narrowed with an `id` / `order_id` / `inventory_item_id` filter
 * before Medusa's validators run, records of other stores answer 404, and
 * every check fails closed.
 */

/** Matches no record, so a list scoped to it is always empty. */
export const NO_MATCH_ID = "myshop_no_match"

const notFoundCustomer = "Cliente nao encontrado nesta loja."
const notFoundGroup = "Grupo de clientes nao encontrado nesta loja."

type Json = Record<string, unknown>

function graph(scope: MedusaRequest["scope"] | MedusaContainer): GraphQuery {
  return scope.resolve<GraphQuery>(ContainerRegistrationKeys.QUERY)
}

function uniq(values: (string | null | undefined)[]): string[] {
  return [...new Set(values.filter((v): v is string => Boolean(v)))]
}

function stringList(value: unknown): string[] {
  if (typeof value === "string") return [value]
  if (Array.isArray(value)) {
    return value.filter((v): v is string => typeof v === "string")
  }
  return []
}

/**
 * Narrows a list filter (`id`, `order_id`, ...) to the allowed ids. A filter
 * the client already sent is intersected, never widened. Returns false when
 * the client sent a filter shape that cannot be intersected safely.
 */
export function narrowQueryFilter(
  query: Json,
  key: string,
  allowed: string[]
): boolean {
  const requested = query[key]
  let ids = allowed
  if (requested !== undefined && requested !== null && requested !== "") {
    if (typeof requested !== "string" && !Array.isArray(requested)) {
      return false
    }
    const wanted = new Set(stringList(requested))
    ids = allowed.filter((id) => wanted.has(id))
  }
  query[key] = ids.length ? ids : [NO_MATCH_ID]
  return true
}

function narrow(
  req: MedusaRequest,
  res: MedusaResponse,
  key: string,
  allowed: string[]
): boolean {
  const nextQuery = cloneQuery(req)
  const ok = narrowQueryFilter(nextQuery, key, allowed)
  if (!ok) {
    res.status(400).json({
      type: "invalid_data",
      message: `O filtro '${key}' só aceita identificadores.`,
    })
    return false
  }
  setQueryObject(req, nextQuery)
  return true
}

/**
 * Runs `fn` with the JSON body of a successful response, before sending it.
 * If `fn` fails the record exists but belongs to no store, so the request
 * answers with an error instead of reporting success.
 */
export function beforeSuccessJson(
  req: MedusaRequest,
  res: MedusaResponse,
  fn: (body: Json) => Promise<void>
) {
  const original = res.json.bind(res)
  res.json = ((body: unknown) => {
    if (res.statusCode >= 400 || !body || typeof body !== "object") {
      return original(body)
    }
    Promise.resolve()
      .then(() => fn(body as Json))
      .then(
        () => original(body),
        (error) => {
          const logger = req.scope.resolve(ContainerRegistrationKeys.LOGGER) as {
            error: (msg: string) => void
          }
          logger.error(
            `[myshop] could not attach record to its store: ${
              (error as Error)?.message ?? error
            }`
          )
          res.status(500)
          original({
            type: "unexpected_state",
            message:
              "O registo foi criado mas não foi possível associá-lo à loja. Tente novamente.",
          })
        }
      )
    return res
  }) as MedusaResponse["json"]
}

// ---------------------------------------------------------------------------
// Customers

export async function customerIdsOfStores(
  scope: MedusaRequest["scope"] | MedusaContainer,
  storeIds: string[]
): Promise<string[]> {
  if (!storeIds.length) return []
  const { data } = await graph(scope).graph({
    entity: StoreCustomerLink.entryPoint,
    fields: ["customer_id"],
    filters: { myshop_store_id: storeIds },
  })
  return uniq(
    ((data ?? []) as { customer_id?: string }[]).map((row) => row?.customer_id)
  )
}

/** Stores each customer is linked to. */
export async function storesOfCustomers(
  scope: MedusaRequest["scope"] | MedusaContainer,
  customerIds: string[]
): Promise<Map<string, string[]>> {
  const result = new Map<string, string[]>()
  if (!customerIds.length) return result
  const { data } = await graph(scope).graph({
    entity: StoreCustomerLink.entryPoint,
    fields: ["customer_id", "myshop_store_id"],
    filters: { customer_id: customerIds },
  })
  for (const row of (data ?? []) as {
    customer_id?: string
    myshop_store_id?: string
  }[]) {
    if (!row?.customer_id || !row.myshop_store_id) continue
    const list = result.get(row.customer_id) ?? []
    list.push(row.myshop_store_id)
    result.set(row.customer_id, list)
  }
  return result
}

/** Links customers to a store (idempotent). */
export async function linkCustomersToStore(
  scope: MedusaRequest["scope"] | MedusaContainer,
  storeId: string,
  customerIds: (string | null | undefined)[]
): Promise<number> {
  const ids = uniq(customerIds)
  if (!storeId || !ids.length) return 0
  const existing = await storesOfCustomers(scope, ids)
  const missing = ids.filter((id) => !existing.get(id)?.includes(storeId))
  if (!missing.length) return 0
  const link = scope.resolve(ContainerRegistrationKeys.LINK) as {
    create: (data: unknown) => Promise<unknown>
  }
  await link.create(
    missing.map((customerId) => ({
      [MYSHOP_MODULE]: { myshop_store_id: storeId },
      [Modules.CUSTOMER]: { customer_id: customerId },
    }))
  )
  return missing.length
}

/** MyShop store that sells through a sales channel, if any. */
export async function storeIdForChannel(
  scope: MedusaRequest["scope"] | MedusaContainer,
  channelId: string | null | undefined
): Promise<string | null> {
  if (!channelId) return null
  const myshop = scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const stores = await myshop.listMyshopStores(
    { sales_channel_id: channelId },
    { select: ["id"], take: 2 }
  )
  // A channel shared by two stores is not trusted for ownership.
  return stores.length === 1 ? stores[0].id : null
}

/**
 * Links the customers of every store's existing orders to that store. Runs
 * during store sync so customers created before store isolation show up in
 * the right admin.
 */
export async function backfillCustomerStoreLinks(
  container: MedusaContainer
): Promise<number> {
  const myshop = container.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const stores = (await myshop.listMyshopStores(
    {},
    { select: ["id", "sales_channel_id"], take: 5000 }
  )) as { id: string; sales_channel_id?: string | null }[]

  const byChannel = new Map<string, string[]>()
  for (const store of stores) {
    if (!store.sales_channel_id) continue
    const list = byChannel.get(store.sales_channel_id) ?? []
    list.push(store.id)
    byChannel.set(store.sales_channel_id, list)
  }

  let linked = 0
  for (const [channelId, storeIds] of byChannel) {
    if (storeIds.length !== 1) continue // shared channel: ownership unclear
    const { data } = await graph(container).graph({
      entity: "order",
      fields: ["customer_id"],
      filters: { sales_channel_id: channelId },
    })
    const customerIds = ((data ?? []) as { customer_id?: string | null }[]).map(
      (row) => row?.customer_id
    )
    linked += await linkCustomersToStore(container, storeIds[0], customerIds)
  }
  return linked
}

// ---------------------------------------------------------------------------
// Customer groups

export async function groupIdsOfStore(
  scope: MedusaRequest["scope"] | MedusaContainer,
  storeId: string
): Promise<string[]> {
  const { data } = await graph(scope).graph({
    entity: StoreCustomerGroupLink.entryPoint,
    fields: ["customer_group_id"],
    filters: { myshop_store_id: storeId },
  })
  return uniq(
    ((data ?? []) as { customer_group_id?: string }[]).map(
      (row) => row?.customer_group_id
    )
  )
}

async function linkGroupToStore(
  scope: MedusaRequest["scope"],
  storeId: string,
  groupId: string
) {
  const link = scope.resolve(ContainerRegistrationKeys.LINK) as {
    create: (data: unknown) => Promise<unknown>
  }
  await link.create({
    [MYSHOP_MODULE]: { myshop_store_id: storeId },
    [Modules.CUSTOMER]: { customer_group_id: groupId },
  })
}

function linkBodyIds(body: Json): string[] {
  return [...stringList(body.add), ...stringList(body.remove)]
}

export async function scopeAdminCustomersMiddleware(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  const segments = adminPathSegments(req)
  if (segments[0] !== "customers") return next()

  const ctx = await getAdminStoreContext(req)
  const storeId = ctx?.store?.id ?? null
  const method = req.method.toUpperCase()
  const id = segments[1]

  // List, create and export
  if (!id || id === "export") {
    if (method === "GET" || id === "export") {
      const allowed = storeId ? await customerIdsOfStores(req.scope, [storeId]) : []
      if (!narrow(req, res, "id", allowed)) return
      return next()
    }
    if (method === "POST") {
      if (!storeId) return noActiveStore(res)
      beforeSuccessJson(req, res, async (body) => {
        const customer = body.customer as { id?: string } | undefined
        await linkCustomersToStore(req.scope, storeId, [customer?.id])
      })
    }
    return next()
  }

  if (!storeId) return notFound(res, notFoundCustomer)
  const stores = (await storesOfCustomers(req.scope, [id])).get(id) ?? []
  if (!stores.includes(storeId)) return notFound(res, notFoundCustomer)

  if (method !== "GET") {
    // A customer who also buys in someone else's store is shared data: this
    // admin may look, but not change or delete it.
    const owned = new Set(ctx?.ownedStoreIds ?? [])
    if (stores.some((store) => !owned.has(store))) {
      return forbidden(
        res,
        "Este cliente também compra noutra loja MyShop, por isso só pode ser consultado."
      )
    }
    if (segments[2] === "customer-groups") {
      const groups = new Set(await groupIdsOfStore(req.scope, storeId))
      if (linkBodyIds(bodyOf(req)).some((groupId) => !groups.has(groupId))) {
        return notFound(res, notFoundGroup)
      }
    }
  }
  return next()
}

export async function scopeAdminCustomerGroupsMiddleware(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  const segments = adminPathSegments(req)
  if (segments[0] !== "customer-groups") return next()

  const ctx = await getAdminStoreContext(req)
  const storeId = ctx?.store?.id ?? null
  const method = req.method.toUpperCase()
  const id = segments[1]

  if (!id) {
    if (method === "GET") {
      const allowed = storeId ? await groupIdsOfStore(req.scope, storeId) : []
      if (!narrow(req, res, "id", allowed)) return
      return next()
    }
    if (method === "POST") {
      if (!storeId) return noActiveStore(res)
      beforeSuccessJson(req, res, async (body) => {
        const group = body.customer_group as { id?: string } | undefined
        if (group?.id) await linkGroupToStore(req.scope, storeId, group.id)
      })
    }
    return next()
  }

  if (!storeId) return notFound(res, notFoundGroup)
  const groups = await groupIdsOfStore(req.scope, storeId)
  if (!groups.includes(id)) return notFound(res, notFoundGroup)

  if (segments[2] === "customers" && method === "POST") {
    const ids = linkBodyIds(bodyOf(req))
    if (ids.length) {
      const stores = await storesOfCustomers(req.scope, ids)
      if (ids.some((customerId) => !stores.get(customerId)?.includes(storeId))) {
        return notFound(res, notFoundCustomer)
      }
    }
  }
  return next()
}

/**
 * Draft orders and order transfers may only use customers of the active
 * store; the customer of a new draft order is linked to it.
 */
export async function scopeAdminOrderCustomersMiddleware(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  if (req.method.toUpperCase() !== "POST") return next()
  const segments = adminPathSegments(req)
  const isDraftCreate = segments[0] === "draft-orders" && segments.length === 1
  const isDraftUpdate = segments[0] === "draft-orders" && segments.length === 2
  const isTransfer = segments[0] === "orders" && segments[2] === "transfer"
  if (!isDraftCreate && !isDraftUpdate && !isTransfer) return next()

  const ctx = await getAdminStoreContext(req)
  const storeId = ctx?.store?.id ?? null
  if (!storeId) return noActiveStore(res)

  const customerId = bodyOf(req).customer_id
  if (typeof customerId === "string" && customerId) {
    const stores = (await storesOfCustomers(req.scope, [customerId])).get(customerId)
    if (!stores?.includes(storeId)) return notFound(res, notFoundCustomer)
  }

  if (isDraftCreate || isDraftUpdate) {
    beforeSuccessJson(req, res, async (body) => {
      const draft = body.draft_order as { customer_id?: string | null } | undefined
      await linkCustomersToStore(req.scope, storeId, [draft?.customer_id])
    })
  }
  return next()
}

// ---------------------------------------------------------------------------
// Returns, claims, exchanges, order edits, order changes

const ORDER_CHILD_ENTITY: Record<string, string> = {
  returns: "return",
  claims: "order_claim",
  exchanges: "order_exchange",
  "order-changes": "order_change",
}

export async function orderIdsInChannel(
  scope: MedusaRequest["scope"],
  channelId: string
): Promise<string[]> {
  const { data } = await graph(scope).graph({
    entity: "order",
    fields: ["id"],
    filters: { sales_channel_id: channelId },
  })
  return uniq(((data ?? []) as { id?: string }[]).map((row) => row?.id))
}

async function orderIdOf(
  scope: MedusaRequest["scope"],
  entity: string,
  id: string
): Promise<string | null> {
  const { data } = await graph(scope).graph({
    entity,
    fields: ["id", "order_id"],
    filters: { id },
  })
  const row = data?.[0] as { order_id?: string | null } | undefined
  return row?.order_id ?? null
}

async function orderInChannel(
  scope: MedusaRequest["scope"],
  orderId: string | null,
  channelId: string
): Promise<boolean> {
  if (!orderId) return false
  const order = await orderChannel({ scope } as MedusaRequest, orderId)
  return order.found && order.channelId === channelId
}

export async function scopeAdminOrderChildrenMiddleware(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  const segments = adminPathSegments(req)
  const kind = segments[0]
  const isOrderEdit = kind === "order-edits"
  if (!ORDER_CHILD_ENTITY[kind] && !isOrderEdit) return next()

  const ctx = await getAdminStoreContext(req)
  const channelId = ctx?.store?.sales_channel_id ?? null
  const method = req.method.toUpperCase()
  const id = segments[1]
  const message = "Pedido nao encontrado nesta loja."

  if (!id) {
    if (method === "GET") {
      const allowed = channelId ? await orderIdsInChannel(req.scope, channelId) : []
      if (!narrow(req, res, "order_id", allowed)) return
      return next()
    }
    if (method === "POST") {
      if (!channelId) return noActiveStore(res)
      const orderId = bodyOf(req).order_id
      if (
        typeof orderId !== "string" ||
        !(await orderInChannel(req.scope, orderId, channelId))
      ) {
        return notFound(res, message)
      }
    }
    return next()
  }

  if (!channelId) return notFound(res, message)
  // An order edit is addressed by its order id.
  const orderId = isOrderEdit
    ? id
    : await orderIdOf(req.scope, ORDER_CHILD_ENTITY[kind], id)
  if (!(await orderInChannel(req.scope, orderId, channelId))) {
    return notFound(res, message)
  }
  return next()
}

// ---------------------------------------------------------------------------
// Variants, inventory items, reservations

export async function variantIdsInChannel(
  scope: MedusaRequest["scope"],
  channelId: string
): Promise<string[]> {
  const { data: links } = await graph(scope).graph({
    entity: "product_sales_channel",
    fields: ["product_id"],
    filters: { sales_channel_id: channelId },
  })
  const productIds = uniq(
    ((links ?? []) as { product_id?: string }[]).map((row) => row?.product_id)
  )
  if (!productIds.length) return []
  const { data } = await graph(scope).graph({
    entity: "variant",
    fields: ["id"],
    filters: { product_id: productIds },
  })
  return uniq(((data ?? []) as { id?: string }[]).map((row) => row?.id))
}

export async function inventoryItemIdsInChannel(
  scope: MedusaRequest["scope"],
  channelId: string
): Promise<string[]> {
  const variantIds = await variantIdsInChannel(scope, channelId)
  if (!variantIds.length) return []
  const { data } = await graph(scope).graph({
    entity: "product_variant_inventory_item",
    fields: ["inventory_item_id"],
    filters: { variant_id: variantIds },
  })
  return uniq(
    ((data ?? []) as { inventory_item_id?: string }[]).map(
      (row) => row?.inventory_item_id
    )
  )
}

export async function scopeAdminVariantsMiddleware(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  const segments = adminPathSegments(req)
  if (segments[0] !== "product-variants") return next()
  const ctx = await getAdminStoreContext(req)
  const channelId = ctx?.store?.sales_channel_id ?? null
  const allowed = channelId ? await variantIdsInChannel(req.scope, channelId) : []
  const id = segments[1]

  if (req.method.toUpperCase() === "GET") {
    const original = res.json.bind(res)
    res.json = ((payload: unknown) => {
      if (res.statusCode < 400 && payload && typeof payload === "object") {
        maskProductSkusInPayload(payload)
      }
      return original(payload)
    }) as MedusaResponse["json"]
  }

  if (!id) {
    if (!narrow(req, res, "id", allowed)) return
    return next()
  }
  if (!allowed.includes(id)) return notFound(res, "Variante nao encontrada nesta loja.")
  return next()
}

async function inventoryLevelItemIds(
  scope: MedusaRequest["scope"],
  levelIds: string[]
): Promise<string[]> {
  if (!levelIds.length) return []
  const { data } = await graph(scope).graph({
    entity: "inventory_level",
    fields: ["id", "inventory_item_id"],
    filters: { id: levelIds },
  })
  const rows = (data ?? []) as { id?: string; inventory_item_id?: string }[]
  // Unknown level ids are reported as a foreign item so the request fails.
  return levelIds.map(
    (levelId) =>
      rows.find((row) => row?.id === levelId)?.inventory_item_id ?? NO_MATCH_ID
  )
}

export async function scopeAdminInventoryMiddleware(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  const segments = adminPathSegments(req)
  const kind = segments[0]
  if (kind !== "inventory-items" && kind !== "reservations") return next()

  const ctx = await getAdminStoreContext(req)
  const channelId = ctx?.store?.sales_channel_id ?? null
  const method = req.method.toUpperCase()
  const id = segments[1]
  const message = "Artigo de inventario nao encontrado nesta loja."
  const allowed = channelId ? await inventoryItemIdsInChannel(req.scope, channelId) : []
  const allowedSet = new Set(allowed)

  if (kind === "reservations") {
    if (!id) {
      if (method === "GET") {
        if (!narrow(req, res, "inventory_item_id", allowed)) return
        return next()
      }
      if (method === "POST") {
        const itemId = bodyOf(req).inventory_item_id
        if (typeof itemId !== "string" || !allowedSet.has(itemId)) {
          return notFound(res, message)
        }
      }
      return next()
    }
    const { data } = await graph(req.scope).graph({
      entity: "reservation",
      fields: ["id", "inventory_item_id"],
      filters: { id },
    })
    const itemId = (data?.[0] as { inventory_item_id?: string } | undefined)
      ?.inventory_item_id
    if (!itemId || !allowedSet.has(itemId)) {
      return notFound(res, "Reserva nao encontrada nesta loja.")
    }
    return next()
  }

  // /admin/inventory-items
  if (!id || id === "export") {
    if (method === "GET" || id === "export") {
      if (!narrow(req, res, "id", allowed)) return
      return next()
    }
    // Stock is created with the product variant, so it always has a store.
    return forbidden(
      res,
      "Crie o stock a partir da variante do produto, para que fique na sua loja."
    )
  }

  if (id === "location-levels") {
    // POST /admin/inventory-items/location-levels/batch
    const body = bodyOf(req)
    const entries = [
      ...(Array.isArray(body.create) ? body.create : []),
      ...(Array.isArray(body.update) ? body.update : []),
    ] as Json[]
    const itemIds = [
      ...entries.map((entry) => String(entry?.inventory_item_id ?? NO_MATCH_ID)),
      ...(await inventoryLevelItemIds(req.scope, stringList(body.delete))),
    ]
    if (itemIds.some((itemId) => !allowedSet.has(itemId))) {
      return notFound(res, message)
    }
    return next()
  }

  if (!allowedSet.has(id)) return notFound(res, message)
  return next()
}

// ---------------------------------------------------------------------------
// Storefront

/** A customer who registers on a store's storefront belongs to that store. */
export function linkRegisteredCustomerMiddleware(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  const path = (req.originalUrl || req.url || "").split("?")[0].replace(/\/+$/, "")
  if (req.method.toUpperCase() !== "POST" || path !== "/store/customers") {
    return next()
  }
  const tenant = (req as MedusaRequest & { myshop_tenant?: { id?: string } })
    .myshop_tenant
  if (tenant?.id) {
    const storeId = tenant.id
    beforeSuccessJson(req, res, async (body) => {
      const customer = body.customer as { id?: string } | undefined
      await linkCustomersToStore(req.scope, storeId, [customer?.id])
    })
  }
  return next()
}
