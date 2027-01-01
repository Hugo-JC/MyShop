import type {
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { MYSHOP_MODULE } from "../modules/myshop"
import type MyshopModuleService from "../modules/myshop/service"
import {
  dedupeImageUrls,
  pickUniqueStoreHandle,
  slugifyProductHandle,
} from "./product-handle"
import {
  maskProductSkusInPayload,
  resolveUniqueStoreSku,
  type SkuVariantSnapshot,
} from "./product-sku"
import { getAdminActorId } from "./store-ownership"
import {
  extractTigrisKeyFromUrl,
  isKeyOwnedByStore,
  runWithUploadContext,
  sanitizeEntityId,
  sanitizeUploadFolder,
  STAGING_ENTITY_SEGMENT,
} from "./tigris-storage"

/**
 * Multi-store isolation for the core Medusa admin routes
 * (`/admin/products`, `/admin/orders`, `/admin/draft-orders`,
 * `/admin/sales-channels`).
 *
 * Each MyShop store sells through its own sales channel. The admin works on
 * one "active store" at a time: the one picked on the store chooser, saved on
 * the user (`metadata.myshop_active_store_id`) and always re-checked against
 * `myshop_store.owner_user_id`. These middlewares then:
 *
 * - filter every list to the active store's sales channel,
 * - put new products / draft orders in that channel (whatever the form sent),
 * - answer 404 for a product, order or channel of any other store.
 *
 * They are registered without a method so they run before Medusa's own
 * validators, which then validate the scoped query/body as usual. Everything
 * fails closed: no active store means empty lists and refused writes.
 */

export const ACTIVE_STORE_METADATA_KEY = "myshop_active_store_id"

/** Matches no sales channel, so a list scoped to it is always empty. */
export const NO_STORE_CHANNEL = "sc_myshop_no_active_store"

export type AdminStoreContext = {
  userId: string
  store: {
    id: string
    name: string
    slug: string
    sales_channel_id: string | null
  } | null
  /** Sales channels of every store this admin owns. */
  ownedChannelIds: string[]
  /** Every store this admin owns. */
  ownedStoreIds: string[]
}

type ScopedRequest = MedusaRequest & {
  __myshopAdminStore?: Promise<AdminStoreContext | null>
}

type OwnedStoreRow = {
  id: string
  name: string
  slug: string
  sales_channel_id?: string | null
}

/** Picks the active store among the admin's own stores (pure, for tests). */
export function pickActiveStore<T extends { id: string }>(
  owned: T[],
  requestedId: string | null | undefined
): T | null {
  if (requestedId) {
    const match = owned.find((store) => store.id === requestedId)
    if (match) return match
  }
  return owned.length === 1 ? owned[0] : null
}

async function loadAdminStoreContext(
  req: MedusaRequest
): Promise<AdminStoreContext | null> {
  const userId = getAdminActorId(req)
  if (!userId) return null

  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const owned = (await myshopService.listMyshopStores(
    { owner_user_id: userId },
    { select: ["id", "name", "slug", "sales_channel_id"], take: 500 }
  )) as OwnedStoreRow[]

  let requestedId: string | null = null
  try {
    const userService = req.scope.resolve(Modules.USER)
    const user = await userService.retrieveUser(userId, {
      select: ["id", "metadata"],
    })
    const value = (user?.metadata as Record<string, unknown> | null)?.[
      ACTIVE_STORE_METADATA_KEY
    ]
    requestedId = typeof value === "string" ? value : null
  } catch {
    requestedId = null
  }

  const active = pickActiveStore(owned, requestedId)
  return {
    userId,
    store: active
      ? {
          id: active.id,
          name: active.name,
          slug: active.slug,
          sales_channel_id: active.sales_channel_id ?? null,
        }
      : null,
    ownedChannelIds: owned
      .map((store) => store.sales_channel_id)
      .filter((id): id is string => Boolean(id)),
    ownedStoreIds: owned.map((store) => store.id),
  }
}

/** Active store of the signed-in admin, resolved once per request. */
export function getAdminStoreContext(
  req: MedusaRequest
): Promise<AdminStoreContext | null> {
  const scoped = req as ScopedRequest
  if (!scoped.__myshopAdminStore) {
    scoped.__myshopAdminStore = loadAdminStoreContext(req)
  }
  return scoped.__myshopAdminStore
}

/** Saves the admin's active store after checking they own it. */
export async function saveActiveStoreForUser(
  req: MedusaRequest,
  userId: string,
  storeId: string
): Promise<boolean> {
  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const [store] = await myshopService.listMyshopStores(
    { id: storeId, owner_user_id: userId },
    { select: ["id"], take: 1 }
  )
  if (!store) return false

  const userService = req.scope.resolve(Modules.USER)
  const user = await userService.retrieveUser(userId, {
    select: ["id", "metadata"],
  })
  await userService.updateUsers({
    id: userId,
    metadata: {
      ...((user?.metadata as Record<string, unknown> | null) ?? {}),
      [ACTIVE_STORE_METADATA_KEY]: storeId,
    },
  })
  ;(req as ScopedRequest).__myshopAdminStore = undefined
  return true
}

// ---------------------------------------------------------------------------
// Path helpers

/** `/admin/products/prod_1/variants?x` -> ["products", "prod_1", "variants"] */
export function adminPathSegments(req: MedusaRequest): string[] {
  const raw = (req.originalUrl || req.url || "").split("?")[0] || ""
  return raw
    .replace(/^\/admin\/?/, "")
    .split("/")
    .filter(Boolean)
    .map((segment) => {
      try {
        return decodeURIComponent(segment)
      } catch {
        return segment
      }
    })
}

type Json = Record<string, unknown>

export function bodyOf(req: MedusaRequest): Json {
  return req.body && typeof req.body === "object" ? (req.body as Json) : {}
}

/**
 * Defines a mutable own `query` object on `req`. Needed on Express 5, where
 * `req.query` is a prototype getter that re-parses the URL on every read so
 * in-place mutations are silently lost before Medusa validates the query.
 */
export function setQueryObject(req: MedusaRequest, nextQuery: Json) {
  Object.defineProperty(req, "query", {
    value: nextQuery,
    writable: true,
    configurable: true,
    enumerable: true,
  })
}

export function cloneQuery(req: MedusaRequest): Json {
  const current = req.query
  const copy = Object.create(null) as Json
  if (current && typeof current === "object") {
    Object.assign(copy, current)
  }
  return copy
}

export function setQuery(req: MedusaRequest, key: string, value: unknown) {
  const query = cloneQuery(req)
  query[key] = value
  setQueryObject(req, query)
}

export function notFound(res: MedusaResponse, message: string) {
  return res.status(404).json({ type: "not_found", message })
}

export function noActiveStore(res: MedusaResponse) {
  return res.status(409).json({
    type: "no_active_store",
    message:
      "Escolha uma loja ativa (menu da conta → Trocar de loja) antes de continuar.",
  })
}

export function forbidden(res: MedusaResponse, message: string) {
  return res.status(403).json({ type: "not_allowed", message })
}

export type GraphQuery = {
  graph: (args: {
    entity: string
    fields: string[]
    filters?: Record<string, unknown>
    withDeleted?: boolean
  }) => Promise<{ data?: unknown[] }>
}

export async function productChannels(
  req: MedusaRequest,
  productIds: string[]
): Promise<Map<string, string[]>> {
  const result = new Map<string, string[]>()
  if (!productIds.length) return result
  const query = req.scope.resolve<GraphQuery>(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "product",
    fields: ["id", "sales_channels.id"],
    filters: { id: productIds },
  })
  for (const row of (data ?? []) as {
    id: string
    sales_channels?: ({ id?: string } | null)[] | null
  }[]) {
    if (!row?.id) continue
    result.set(
      row.id,
      (row.sales_channels ?? [])
        .map((channel) => channel?.id)
        .filter((id): id is string => Boolean(id))
    )
  }
  return result
}

/** True when the product is sold in the given channel. */
export function productBelongsToChannel(
  channels: string[] | undefined,
  channelId: string | null
): boolean {
  return Boolean(channelId && channels?.includes(channelId))
}

// ---------------------------------------------------------------------------
// /admin/products

const PRODUCT_COLLECTION_ACTIONS = new Set(["batch", "export", "import", "imports"])

function forceChannel(target: Json, channelId: string) {
  target.sales_channels = [{ id: channelId }]
}

function stampProductOwnership(
  target: Json,
  store: { id: string; slug: string }
) {
  const existing =
    target.metadata && typeof target.metadata === "object"
      ? (target.metadata as Json)
      : {}
  target.metadata = {
    ...existing,
    myshop_store_id: store.id,
    myshop_store_slug: store.slug,
  }
}

function dedupeProductPayloadImages(target: Json) {
  if (!Array.isArray(target.images)) return
  const seen = new Set<string>()
  const next: unknown[] = []
  for (const item of target.images) {
    if (typeof item === "string") {
      const [clean] = dedupeImageUrls([item])
      if (clean && !seen.has(clean)) {
        seen.add(clean)
        next.push(clean)
      }
      continue
    }
    if (item && typeof item === "object") {
      const url = (item as Json).url
      if (typeof url === "string") {
        const [clean] = dedupeImageUrls([url])
        if (clean && !seen.has(clean)) {
          seen.add(clean)
          next.push({ ...(item as Json), url: clean })
        }
        continue
      }
    }
    next.push(item)
  }
  target.images = next
}

async function loadExistingHandlesByBase(
  req: MedusaRequest,
  base: string
): Promise<string[]> {
  try {
    const query = req.scope.resolve<GraphQuery>(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({
      entity: "product",
      fields: ["handle"],
      filters: { handle: { $like: `${base}%` } },
    })
    return ((data ?? []) as Array<{ handle?: string | null }>)
      .map((row) => row.handle)
      .filter((h): h is string => Boolean(h))
  } catch {
    return []
  }
}

async function loadSkuVariantSnapshots(
  req: MedusaRequest,
  skuPrefix: string
): Promise<SkuVariantSnapshot[]> {
  try {
    const query = req.scope.resolve<GraphQuery>(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({
      entity: "variant",
      fields: [
        "id",
        "sku",
        "metadata",
        "product.metadata",
        "product.sales_channels.id",
      ],
      filters: { sku: { $ilike: `${skuPrefix}%` } },
    })
    return ((data ?? []) as Array<{
      id?: string
      sku?: string | null
      metadata?: Record<string, unknown> | null
      product?: {
        metadata?: Record<string, unknown> | null
        sales_channels?: Array<{ id?: string | null } | null> | null
      } | null
    }>).map((row) => ({
      id: row.id ?? null,
      sku: row.sku ?? null,
      metadata: row.metadata ?? null,
      storeId:
        typeof row.product?.metadata?.myshop_store_id === "string"
          ? row.product.metadata.myshop_store_id
          : null,
      salesChannelIds: (row.product?.sales_channels ?? [])
        .map((c) => c?.id)
        .filter((id): id is string => Boolean(id)),
    }))
  } catch {
    return []
  }
}

async function normalizeVariantSkusInPayload(
  req: MedusaRequest,
  res: MedusaResponse,
  target: Json,
  store: { id: string; slug: string; sales_channel_id: string | null },
  excludeVariantId?: string | null
): Promise<boolean> {
  const variants = Array.isArray(target.variants) ? (target.variants as Json[]) : null
  const targets: Json[] = variants
    ? variants.filter((v): v is Json => Boolean(v && typeof v === "object"))
    : typeof target.sku === "string"
      ? [target]
      : []

  if (!targets.length) return true

  const batchSnapshots: SkuVariantSnapshot[] = []
  for (const variant of targets) {
    if (typeof variant.sku !== "string") continue
    const rawSku = variant.sku.trim()
    if (!rawSku) continue

    const existing = await loadSkuVariantSnapshots(req, rawSku)
    const variantId =
      excludeVariantId ||
      (typeof variant.id === "string" ? variant.id : null)
    const resolved = resolveUniqueStoreSku({
      desiredSku: rawSku,
      storeId: store.id,
      storeSlug: store.slug,
      salesChannelId: store.sales_channel_id,
      excludeVariantId: variantId,
      existingVariants: [...existing, ...batchSnapshots],
    })
    if (!resolved.ok) {
      res.status(409).json({
        type: "duplicate_error",
        message: resolved.message,
      })
      return false
    }

    variant.sku = resolved.dbSku
    const meta =
      variant.metadata && typeof variant.metadata === "object"
        ? (variant.metadata as Json)
        : {}
    variant.metadata = {
      ...meta,
      myshop_sku: resolved.displaySku,
      myshop_store_id: store.id,
    }
    batchSnapshots.push({
      id: variantId,
      sku: resolved.dbSku,
      metadata: variant.metadata as Json,
      storeId: store.id,
      salesChannelIds: store.sales_channel_id ? [store.sales_channel_id] : [],
    })
  }
  return true
}

function attachSkuDisplayMask(res: MedusaResponse) {
  const original = res.json.bind(res)
  res.json = ((payload: unknown) => {
    if (res.statusCode < 400 && payload && typeof payload === "object") {
      maskProductSkusInPayload(payload)
    }
    return original(payload)
  }) as MedusaResponse["json"]
}

export async function scopeAdminProductsMiddleware(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  const segments = adminPathSegments(req)
  if (segments[0] !== "products") return next()

  const ctx = await getAdminStoreContext(req)
  const store = ctx?.store ?? null
  const channelId = store?.sales_channel_id ?? null
  const method = req.method.toUpperCase()
  const second = segments[1]

  if (method === "GET") {
    attachSkuDisplayMask(res)
  }

  // List / create
  if (!second) {
    if (method === "GET") {
      setQuery(req, "sales_channel_id", [channelId ?? NO_STORE_CHANNEL])
      return next()
    }
    if (method === "POST") {
      if (!channelId || !store) return noActiveStore(res)
      const body = bodyOf(req)
      forceChannel(body, channelId)
      stampProductOwnership(body, store)
      dedupeProductPayloadImages(body)

      const baseHandle =
        slugifyProductHandle(typeof body.handle === "string" ? body.handle : undefined) ||
        slugifyProductHandle(typeof body.title === "string" ? body.title : undefined) ||
        "produto"
      const existingHandles = await loadExistingHandlesByBase(req, baseHandle)
      body.handle = pickUniqueStoreHandle({
        desiredHandle: typeof body.handle === "string" ? body.handle : undefined,
        title: typeof body.title === "string" ? body.title : undefined,
        storeSlug: store.slug,
        existingHandles,
      })

      const ok = await normalizeVariantSkusInPayload(req, res, body, store)
      if (!ok) return
      attachSkuDisplayMask(res)
      return next()
    }
    return next()
  }

  if (PRODUCT_COLLECTION_ACTIONS.has(second)) {
    if (second === "export") {
      if (!channelId) return noActiveStore(res)
      setQuery(req, "sales_channel_id", [channelId])
      return next()
    }
    if (second === "import" || second === "imports") {
      return forbidden(
        res,
        "A importação por CSV ainda não está disponível no modo multi-loja. Crie os produtos pelo formulário da sua loja."
      )
    }
    // batch
    if (!channelId || !store) return noActiveStore(res)
    const body = bodyOf(req)
    const create = Array.isArray(body.create) ? (body.create as Json[]) : []
    const update = Array.isArray(body.update) ? (body.update as Json[]) : []
    const remove = Array.isArray(body.delete) ? (body.delete as unknown[]) : []
    for (const item of create) {
      if (!item) continue
      forceChannel(item, channelId)
      stampProductOwnership(item, store)
      dedupeProductPayloadImages(item)
      const baseHandle =
        slugifyProductHandle(typeof item.handle === "string" ? item.handle : undefined) ||
        slugifyProductHandle(typeof item.title === "string" ? item.title : undefined) ||
        "produto"
      const existingHandles = await loadExistingHandlesByBase(req, baseHandle)
      item.handle = pickUniqueStoreHandle({
        desiredHandle: typeof item.handle === "string" ? item.handle : undefined,
        title: typeof item.title === "string" ? item.title : undefined,
        storeSlug: store.slug,
        existingHandles,
      })
      const ok = await normalizeVariantSkusInPayload(req, res, item, store)
      if (!ok) return
    }
    const ids = [
      ...update.map((item) => item?.id),
      ...remove,
    ].filter((id): id is string => typeof id === "string")
    const channels = await productChannels(req, ids)
    if (ids.some((id) => !productBelongsToChannel(channels.get(id), channelId))) {
      return notFound(res, "Produto nao encontrado nesta loja.")
    }
    for (const item of update) {
      if (!item) continue
      if (item.sales_channels !== undefined) forceChannel(item, channelId)
      stampProductOwnership(item, store)
      dedupeProductPayloadImages(item)
      const ok = await normalizeVariantSkusInPayload(req, res, item, store)
      if (!ok) return
    }
    attachSkuDisplayMask(res)
    return next()
  }

  // /admin/products/:id and everything under it
  if (!channelId || !store) return notFound(res, "Produto nao encontrado nesta loja.")
  const channels = await productChannels(req, [second])
  if (!channels.has(second)) return next() // let Medusa answer its own 404
  if (!productBelongsToChannel(channels.get(second), channelId)) {
    return notFound(res, "Produto nao encontrado nesta loja.")
  }
  if (method === "POST") {
    const body = bodyOf(req)
    if (segments.length === 2) {
      if (body.sales_channels !== undefined) forceChannel(body, channelId)
      stampProductOwnership(body, store)
      dedupeProductPayloadImages(body)
      const ok = await normalizeVariantSkusInPayload(req, res, body, store)
      if (!ok) return
      attachSkuDisplayMask(res)
    } else if (segments[2] === "variants") {
      const variantId = segments[3] && segments[3] !== "batch" ? segments[3] : null
      if (segments[3] === "batch") {
        const entries = [
          ...(Array.isArray(body.create) ? (body.create as Json[]) : []),
          ...(Array.isArray(body.update) ? (body.update as Json[]) : []),
        ]
        for (const entry of entries) {
          if (!entry || typeof entry !== "object") continue
          const ok = await normalizeVariantSkusInPayload(
            req,
            res,
            entry,
            store,
            typeof entry.id === "string" ? entry.id : null
          )
          if (!ok) return
        }
      } else {
        const ok = await normalizeVariantSkusInPayload(req, res, body, store, variantId)
        if (!ok) return
      }
      attachSkuDisplayMask(res)
    }
  }
  return next()
}

// ---------------------------------------------------------------------------
// /admin/orders and /admin/draft-orders

export async function orderChannel(
  req: MedusaRequest,
  orderId: string
): Promise<{ found: boolean; channelId: string | null }> {
  const query = req.scope.resolve<GraphQuery>(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "order",
    fields: ["id", "sales_channel_id"],
    filters: { id: orderId },
  })
  const row = data?.[0] as { id?: string; sales_channel_id?: string | null } | undefined
  return { found: Boolean(row?.id), channelId: row?.sales_channel_id ?? null }
}

export async function scopeAdminOrdersMiddleware(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  const segments = adminPathSegments(req)
  if (segments[0] !== "orders" && segments[0] !== "draft-orders") return next()

  const ctx = await getAdminStoreContext(req)
  const channelId = ctx?.store?.sales_channel_id ?? null
  const method = req.method.toUpperCase()
  const id = segments[1]

  if (!id) {
    if (method === "GET") {
      setQuery(req, "sales_channel_id", [channelId ?? NO_STORE_CHANNEL])
      return next()
    }
    if (method === "POST" && segments[0] === "draft-orders") {
      if (!channelId) return noActiveStore(res)
      bodyOf(req).sales_channel_id = channelId
    }
    return next()
  }

  // Order exports and other collection actions are scoped like the list.
  if (id === "export") {
    if (!channelId) return noActiveStore(res)
    setQuery(req, "sales_channel_id", [channelId])
    return next()
  }

  if (!channelId) return notFound(res, "Encomenda nao encontrada nesta loja.")
  const order = await orderChannel(req, id)
  if (!order.found) return next()
  if (order.channelId !== channelId) {
    return notFound(res, "Encomenda nao encontrada nesta loja.")
  }
  if (
    (method === "POST" || method === "PATCH" || method === "PUT") &&
    segments.length === 2
  ) {
    const body = bodyOf(req)
    if (body.sales_channel_id !== undefined) body.sales_channel_id = channelId
  }
  return next()
}

// ---------------------------------------------------------------------------
// /admin/sales-channels

export async function scopeAdminSalesChannelsMiddleware(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  const segments = adminPathSegments(req)
  if (segments[0] !== "sales-channels") return next()

  const ctx = await getAdminStoreContext(req)
  const channelId = ctx?.store?.sales_channel_id ?? null
  const method = req.method.toUpperCase()
  const id = segments[1]

  if (!id) {
    if (method === "GET") {
      setQuery(req, "id", [channelId ?? NO_STORE_CHANNEL])
      return next()
    }
    return forbidden(
      res,
      "Cada loja MyShop tem o seu próprio canal de vendas. Crie uma nova loja em vez de um canal."
    )
  }

  if (!channelId || id !== channelId) {
    return notFound(res, "Canal de vendas nao encontrado.")
  }

  if (method === "DELETE" && segments.length === 2) {
    return forbidden(
      res,
      "O canal de vendas da loja não pode ser apagado. Para remover tudo, elimine a loja."
    )
  }

  // Adding products to the channel: only products already in one of this
  // admin's own stores (or in none) may be added.
  if (segments[2] === "products" && method === "POST") {
    const body = bodyOf(req)
    const add = Array.isArray(body.add)
      ? (body.add as unknown[]).filter((v): v is string => typeof v === "string")
      : []
    if (add.length) {
      const owned = new Set(ctx?.ownedChannelIds ?? [])
      const channels = await productChannels(req, add)
      const foreign = add.some((productId) => {
        const list = channels.get(productId)
        if (!list) return true
        return list.some((channel) => !owned.has(channel))
      })
      if (foreign) {
        return notFound(res, "Produto nao encontrado nas suas lojas.")
      }
    }
  }

  return next()
}

// ---------------------------------------------------------------------------
// /admin/stores

async function loadActiveSalesChannel(
  req: MedusaRequest,
  channelId: string
): Promise<Json | null> {
  try {
    const query = req.scope.resolve<GraphQuery>(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({
      entity: "sales_channel",
      fields: [
        "id",
        "name",
        "description",
        "is_disabled",
        "metadata",
        "created_at",
        "updated_at",
      ],
      filters: { id: channelId },
    })
    const row = data?.[0]
    return row && typeof row === "object" ? (row as Json) : null
  } catch {
    return null
  }
}

function applyTenantChannelToStore(
  store: unknown,
  channelId: string | null,
  channelObj: Json | null
): unknown {
  if (!store || typeof store !== "object") return store
  const record = store as Json
  const next: Json = {
    ...record,
    default_sales_channel_id: channelId,
  }
  if ("default_sales_channel" in record) {
    next.default_sales_channel = channelObj
  }
  return next
}

/**
 * Medusa's built-in admin UI (ProductCreate, Store settings, Sales Channels)
 * reads `store.default_sales_channel_id` from `/admin/stores` and immediately
 * fetches `/admin/sales-channels/:id`. In multi-store mode that must point at
 * the active MyShop store's own channel rather than the global default channel,
 * or `/admin/sales-channels` responds 404 and breaks product creation.
 */
export async function scopeAdminStoresMiddleware(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  const segments = adminPathSegments(req)
  if (segments[0] !== "stores") return next()

  const ctx = await getAdminStoreContext(req)
  const channelId = ctx?.store?.sales_channel_id ?? null
  const method = req.method.toUpperCase()

  if (method === "POST" || method === "PATCH" || method === "PUT") {
    const body = bodyOf(req)
    if (body.default_sales_channel_id !== undefined) {
      if (channelId && body.default_sales_channel_id === channelId) {
        // Keep the tenant's channel from overwriting the global Medusa store.
        delete body.default_sales_channel_id
      } else {
        return forbidden(
          res,
          "Cada loja MyShop usa o seu próprio canal de vendas."
        )
      }
    }
    return next()
  }

  if (method !== "GET") return next()

  const original = res.json.bind(res)
  res.json = ((payload: unknown) => {
    if (res.statusCode >= 400 || !payload || typeof payload !== "object") {
      return original(payload)
    }
    const body = payload as Json
    const storesList = Array.isArray(body.stores) ? body.stores : null
    const singleStore =
      body.store && typeof body.store === "object" ? body.store : null

    if (!storesList && !singleStore) {
      return original(payload)
    }

    const targets = storesList ?? [singleStore]
    const needsChannelObj = Boolean(
      channelId &&
        targets.some(
          (entry) =>
            entry &&
            typeof entry === "object" &&
            "default_sales_channel" in (entry as Json)
        )
    )

    let responded = false
    const sendWithChannel = (channelObj: Json | null) => {
      if (responded || res.headersSent) {
        return res
      }
      responded = true
      const nextBody: Json = { ...body }
      if (storesList) {
        nextBody.stores = storesList.map((entry) =>
          applyTenantChannelToStore(entry, channelId, channelObj)
        )
      }
      if (singleStore) {
        nextBody.store = applyTenantChannelToStore(
          singleStore,
          channelId,
          channelObj
        )
      }
      return original(nextBody)
    }

    if (!needsChannelObj || !channelId) {
      return sendWithChannel(null)
    }

    loadActiveSalesChannel(req, channelId).then(
      (channelObj) => sendWithChannel(channelObj),
      () => sendWithChannel(null)
    )
    return res
  }) as MedusaResponse["json"]

  return next()
}

// ---------------------------------------------------------------------------
// /admin/uploads

function extractProductIdFromReferer(referer?: string): string | undefined {
  if (!referer) return undefined
  const match = referer.match(/\/products\/(prod_[a-zA-Z0-9_-]+)/i)
  return match?.[1] ? sanitizeEntityId(match[1]) : undefined
}

/**
 * Enforces active-store scoping on native Medusa `/admin/uploads*` endpoints.
 *
 * - Rejects `POST /admin/uploads` and `POST /admin/uploads/presigned-urls` with
 *   409 when no active store is selected (preventing root bucket writes).
 * - Stores `{ storeId, folder, entityId }` in AsyncLocalStorage so our custom
 *   Tigris file provider organizes files under
 *   `myshop/<store_id>/products/<product_id|staging>/<name>-<hash>.<ext>`.
 * - Blocks deleting `myshop/<other_store_id>/...` objects belonging to other stores.
 */
export async function scopeAdminUploadsMiddleware(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  const segments = adminPathSegments(req)
  if (segments[0] !== "uploads") return next()

  const ctx = await getAdminStoreContext(req)
  const store = ctx?.store ?? null
  const method = req.method.toUpperCase()

  if (method === "POST") {
    if (!store?.id) {
      return noActiveStore(res)
    }

    const queryRecord =
      req.query && typeof req.query === "object"
        ? (req.query as Record<string, unknown>)
        : {}
    const rawFolder =
      (typeof queryRecord.folder === "string" ? queryRecord.folder : undefined) ||
      (typeof req.headers["x-myshop-folder"] === "string"
        ? req.headers["x-myshop-folder"]
        : undefined)
    const folder = sanitizeUploadFolder(rawFolder || "products")

    const rawEntityId =
      (typeof queryRecord.product_id === "string"
        ? queryRecord.product_id
        : undefined) ||
      (typeof queryRecord.entity_id === "string"
        ? queryRecord.entity_id
        : undefined) ||
      (typeof req.headers["x-myshop-product-id"] === "string"
        ? req.headers["x-myshop-product-id"]
        : undefined) ||
      (typeof req.headers["x-myshop-entity-id"] === "string"
        ? req.headers["x-myshop-entity-id"]
        : undefined) ||
      (folder === "products"
        ? extractProductIdFromReferer(
            typeof req.headers.referer === "string" ? req.headers.referer : undefined
          )
        : undefined)

    let entityId =
      sanitizeEntityId(rawEntityId) ??
      (folder === "products" ? STAGING_ENTITY_SEGMENT : undefined)

    // Never trust client-supplied or Referer-derived product IDs without
    // confirming the product belongs to the active store's sales channel.
    if (
      folder === "products" &&
      entityId &&
      entityId !== STAGING_ENTITY_SEGMENT
    ) {
      const activeChannelId = store.sales_channel_id ?? null
      const channels = activeChannelId
        ? await productChannels(req, [entityId]).catch(() => new Map<string, string[]>())
        : new Map<string, string[]>()
      if (!productBelongsToChannel(channels.get(entityId), activeChannelId)) {
        entityId = STAGING_ENTITY_SEGMENT
      }
    }

    return runWithUploadContext(
      {
        storeId: store.id,
        folder,
        entityId,
      },
      () => next()
    )
  }

  if (method === "DELETE" && segments.length > 1) {
    if (!store?.id) {
      return noActiveStore(res)
    }
    const targetKeyPath = segments.slice(1).join("/")
    const maybeKey = extractTigrisKeyFromUrl(targetKeyPath)
    if (maybeKey && !isKeyOwnedByStore(maybeKey, store.id)) {
      return forbidden(res, "Nao tem permissao para eliminar este ficheiro.")
    }
  }

  return next()
}
