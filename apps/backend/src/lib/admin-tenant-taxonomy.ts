import type {
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  adminPathSegments,
  bodyOf,
  cloneQuery,
  getAdminStoreContext,
  type GraphQuery,
  noActiveStore,
  notFound,
  productBelongsToChannel,
  productChannels,
  setQueryObject,
} from "./admin-tenant-scope"
import { narrowQueryFilter, NO_MATCH_ID } from "./admin-tenant-entities"
import { slugifyProductHandle } from "./product-handle"
import {
  getDisplayTaxonomyValue,
  isTaxonomyOwnedByStore,
  maskTaxonomyValuesInPayload,
  pickUniqueTaxonomyHandle,
  resolveUniqueTaxonomyValue,
  stampStoreMetadata,
  type TaxonomyRowLike,
} from "./taxonomy-scope"
import type { TenantScopedRequest } from "./tenant-guard"

export {
  getDisplayTaxonomyValue,
  isTaxonomyOwnedByStore,
  maskTaxonomyValuesInPayload,
  pickUniqueTaxonomyHandle,
  resolveUniqueTaxonomyValue,
  stampStoreMetadata,
  type TaxonomyRowLike,
}

/**
 * Strict multi-store isolation for Medusa catalog taxonomies:
 * - product_tag (`/admin/product-tags*`, `/store/product-tags*`)
 * - product_type (`/admin/product-types*`, `/store/product-types*`)
 * - product_collection (`/admin/collections*`, `/store/collections*`)
 * - product_category (`/admin/product-categories*`, `/store/product-categories*`)
 *
 * Every taxonomy record created in a store is stamped with
 * `metadata.myshop_store_id` and `metadata.myshop_store_slug`.
 * Legacy records without `myshop_store_id` are visible only if they are
 * linked exclusively to products in that store's sales channel.
 * Unowned or foreign records always fail closed (excluded from lists, 404 on detail).
 */

type Json = Record<string, unknown>

export type TaxonomyKind =
  | "product-tags"
  | "product-types"
  | "collections"
  | "product-categories"

export type TaxonomyConfig = {
  routeSegment: TaxonomyKind
  graphEntity: string
  responseListKey: string
  responseItemKey: string
  hasHandle: boolean
  notFoundMessage: string
  labelField: "value" | "title" | "name"
}

export const TAXONOMY_CONFIGS: Record<TaxonomyKind, TaxonomyConfig> = {
  "product-tags": {
    routeSegment: "product-tags",
    graphEntity: "product_tag",
    responseListKey: "product_tags",
    responseItemKey: "product_tag",
    hasHandle: false,
    notFoundMessage: "Etiqueta nao encontrada nesta loja.",
    labelField: "value",
  },
  "product-types": {
    routeSegment: "product-types",
    graphEntity: "product_type",
    responseListKey: "product_types",
    responseItemKey: "product_type",
    hasHandle: false,
    notFoundMessage: "Tipo de produto nao encontrado nesta loja.",
    labelField: "value",
  },
  collections: {
    routeSegment: "collections",
    graphEntity: "product_collection",
    responseListKey: "collections",
    responseItemKey: "collection",
    hasHandle: true,
    notFoundMessage: "Colecao nao encontrada nesta loja.",
    labelField: "title",
  },
  "product-categories": {
    routeSegment: "product-categories",
    graphEntity: "product_category",
    responseListKey: "product_categories",
    responseItemKey: "product_category",
    hasHandle: true,
    notFoundMessage: "Categoria nao encontrada nesta loja.",
    labelField: "name",
  },
}

function graph(scope: MedusaRequest["scope"] | MedusaContainer): GraphQuery {
  return scope.resolve<GraphQuery>(ContainerRegistrationKeys.QUERY)
}

export async function productIdsInSalesChannel(
  scope: MedusaRequest["scope"] | MedusaContainer,
  salesChannelId: string | null | undefined
): Promise<Set<string>> {
  const result = new Set<string>()
  if (!salesChannelId) return result
  try {
    const { data } = await graph(scope).graph({
      entity: "product_sales_channel",
      fields: ["product_id"],
      filters: { sales_channel_id: salesChannelId },
    })
    for (const row of (data ?? []) as Array<{ product_id?: string | null }>) {
      if (row?.product_id) result.add(row.product_id)
    }
  } catch {
    // Fail closed with empty set if relation cannot be read
  }
  return result
}

export async function taxonomyIdsOwnedByStore(
  scope: MedusaRequest["scope"] | MedusaContainer,
  kind: TaxonomyKind,
  storeId: string,
  salesChannelId?: string | null
): Promise<string[]> {
  if (!storeId) return []
  const config = TAXONOMY_CONFIGS[kind]
  const storeProductIds = await productIdsInSalesChannel(scope, salesChannelId)
  const fields = ["id", "metadata", "products.id"]
  const { data } = await graph(scope).graph({
    entity: config.graphEntity,
    fields,
  })
  const rows = (data ?? []) as TaxonomyRowLike[]
  return rows
    .filter((row) => isTaxonomyOwnedByStore(row, storeId, storeProductIds))
    .map((row) => row.id!)
    .filter(Boolean)
}

async function isSingleTaxonomyOwnedByStore(
  scope: MedusaRequest["scope"] | MedusaContainer,
  kind: TaxonomyKind,
  id: string,
  storeId: string,
  salesChannelId?: string | null
): Promise<{ found: boolean; owned: boolean }> {
  const config = TAXONOMY_CONFIGS[kind]
  const { data } = await graph(scope).graph({
    entity: config.graphEntity,
    fields: ["id", "metadata", "products.id"],
    filters: { id },
  })
  const row = (data?.[0] ?? null) as TaxonomyRowLike | null
  if (!row?.id) return { found: false, owned: false }
  const storeProductIds = await productIdsInSalesChannel(scope, salesChannelId)
  return {
    found: true,
    owned: isTaxonomyOwnedByStore(row, storeId, storeProductIds),
  }
}

function stringList(value: unknown): string[] {
  if (typeof value === "string") return value ? [value] : []
  if (Array.isArray(value)) {
    return value.filter((v): v is string => typeof v === "string" && Boolean(v))
  }
  return []
}

async function ensureTaxonomyHandleUnique(
  scope: MedusaRequest["scope"],
  config: TaxonomyConfig,
  body: Json,
  storeSlug: string,
  excludeId?: string
): Promise<void> {
  if (!config.hasHandle) return
  const labelRaw = typeof body[config.labelField] === "string" ? String(body[config.labelField]) : undefined
  const handleRaw = typeof body.handle === "string" ? body.handle : undefined
  if (!labelRaw && !handleRaw) return

  const base = slugifyProductHandle(handleRaw) || slugifyProductHandle(labelRaw) || "item"
  const { data } = await graph(scope).graph({
    entity: config.graphEntity,
    fields: ["id", "handle"],
  })
  const existingHandles = ((data ?? []) as Array<{ id?: string; handle?: string | null }>)
    .filter((row) => !excludeId || row.id !== excludeId)
    .map((row) => row.handle)
    .filter((h): h is string => Boolean(h))

  const nextHandle = pickUniqueTaxonomyHandle({
    desiredHandle: handleRaw || base,
    label: labelRaw,
    storeSlug,
    existingHandles,
  })
  body.handle = nextHandle
}

function attachTaxonomyValueMask(res: MedusaResponse, kind: TaxonomyKind): void {
  if (kind !== "product-tags" && kind !== "product-types") return
  const origJson = res.json.bind(res)
  res.json = ((payload: unknown) => origJson(maskTaxonomyValuesInPayload(payload))) as typeof res.json
}

async function ensureTaxonomyValueUnique(
  scope: MedusaRequest["scope"],
  config: TaxonomyConfig,
  res: MedusaResponse,
  body: Json,
  store: { id: string; slug: string },
  excludeId?: string
): Promise<boolean> {
  if (config.labelField !== "value" || typeof body.value !== "string") {
    return true
  }
  const { data } = await graph(scope).graph({
    entity: config.graphEntity,
    fields: ["id", "value", "metadata"],
  })
  const rows = (data ?? []) as Array<{
    id?: string | null
    value?: string | null
    metadata?: Record<string, unknown> | null
  }>
  const resolved = resolveUniqueTaxonomyValue({
    desiredValue: body.value,
    storeId: store.id,
    storeSlug: store.slug,
    existingRows: rows,
    excludeId,
  })
  if (!resolved.ok) {
    res.status(409).json({
      type: "duplicate_error",
      message: resolved.message,
    })
    return false
  }
  body.value = resolved.dbValue
  const meta =
    body.metadata && typeof body.metadata === "object"
      ? (body.metadata as Json)
      : {}
  body.metadata = {
    ...meta,
    myshop_value: resolved.displayValue,
  }
  return true
}

function narrowRequestIds(
  req: MedusaRequest,
  res: MedusaResponse,
  allowed: string[]
): boolean {
  const nextQuery = cloneQuery(req)
  const ok = narrowQueryFilter(nextQuery, "id", allowed)
  if (!ok) {
    res.status(400).json({
      type: "invalid_data",
      message: "O filtro 'id' só aceita identificadores.",
    })
    return false
  }
  setQueryObject(req, nextQuery)
  return true
}

function createAdminTaxonomyMiddleware(kind: TaxonomyKind) {
  const config = TAXONOMY_CONFIGS[kind]

  return async function scopeAdminTaxonomyMiddleware(
    req: MedusaRequest,
    res: MedusaResponse,
    next: MedusaNextFunction
  ) {
    const segments = adminPathSegments(req)
    if (segments[0] !== config.routeSegment) return next()

    const ctx = await getAdminStoreContext(req)
    const store = ctx?.store ?? null
    const method = req.method.toUpperCase()
    const id = segments[1]

    attachTaxonomyValueMask(res, kind)

    // List / create
    if (!id) {
      if (method === "GET") {
        const allowed = store
          ? await taxonomyIdsOwnedByStore(
              req.scope,
              kind,
              store.id,
              store.sales_channel_id
            )
          : []
        if (!narrowRequestIds(req, res, allowed)) return
        return next()
      }

      if (method === "POST") {
        if (!store) return noActiveStore(res)
        const body = bodyOf(req)
        stampStoreMetadata(body, store)
        await ensureTaxonomyHandleUnique(req.scope, config, body, store.slug)
        const okVal = await ensureTaxonomyValueUnique(req.scope, config, res, body, store)
        if (!okVal) return
        return next()
      }

      return next()
    }

    // Batch operations on tags/types/etc.
    if (id === "batch") {
      if (!store) return noActiveStore(res)
      const body = bodyOf(req)
      const createList = Array.isArray(body.create) ? (body.create as Json[]) : []
      const updateList = Array.isArray(body.update) ? (body.update as Json[]) : []
      const deleteIds = stringList(body.delete)

      for (const item of createList) {
        if (item && typeof item === "object") {
          stampStoreMetadata(item, store)
          await ensureTaxonomyHandleUnique(req.scope, config, item, store.slug)
          const okVal = await ensureTaxonomyValueUnique(req.scope, config, res, item, store)
          if (!okVal) return
        }
      }

      const checkIds = [
        ...updateList
          .map((item) => item?.id)
          .filter((v): v is string => typeof v === "string" && Boolean(v)),
        ...deleteIds,
      ]
      if (checkIds.length > 0) {
        const allowed = new Set(
          await taxonomyIdsOwnedByStore(
            req.scope,
            kind,
            store.id,
            store.sales_channel_id
          )
        )
        if (checkIds.some((cid) => !allowed.has(cid))) {
          return notFound(res, config.notFoundMessage)
        }
      }
      for (const item of updateList) {
        if (item && typeof item === "object") {
          stampStoreMetadata(item, store)
          const okVal = await ensureTaxonomyValueUnique(
            req.scope,
            config,
            res,
            item,
            store,
            typeof item.id === "string" ? item.id : undefined
          )
          if (!okVal) return
        }
      }
      return next()
    }

    // Detail / update / delete / nested /:id/products
    if (!store) return notFound(res, config.notFoundMessage)
    const ownership = await isSingleTaxonomyOwnedByStore(
      req.scope,
      kind,
      id,
      store.id,
      store.sales_channel_id
    )
    if (!ownership.found) return next()
    if (!ownership.owned) return notFound(res, config.notFoundMessage)

    if (method === "POST" && segments.length === 2) {
      const body = bodyOf(req)
      stampStoreMetadata(body, store)
      if (config.hasHandle && body.handle !== undefined) {
        await ensureTaxonomyHandleUnique(req.scope, config, body, store.slug, id)
      }
      const okVal = await ensureTaxonomyValueUnique(req.scope, config, res, body, store, id)
      if (!okVal) return
    }

    if (segments[2] === "products" && method === "POST") {
      const body = bodyOf(req)
      const addIds = stringList(body.add)
      if (addIds.length > 0) {
        const channels = await productChannels(req, addIds)
        const foreign = addIds.some(
          (productId) => !productBelongsToChannel(channels.get(productId), store.sales_channel_id)
        )
        if (foreign) {
          return notFound(res, "Produto nao encontrado nesta loja.")
        }
      }
    }

    return next()
  }
}

export const scopeAdminProductTagsMiddleware =
  createAdminTaxonomyMiddleware("product-tags")
export const scopeAdminProductTypesMiddleware =
  createAdminTaxonomyMiddleware("product-types")
export const scopeAdminCollectionsMiddleware =
  createAdminTaxonomyMiddleware("collections")
export const scopeAdminProductCategoriesMiddleware =
  createAdminTaxonomyMiddleware("product-categories")

/**
 * Validates that any `collection_id`, `type_id`, `tags`, or `categories`
 * attached during `/admin/products` create/update belong strictly to the
 * active store, blocking cross-store taxonomy references.
 */
export async function validateProductTaxonomyReferences(
  req: MedusaRequest,
  res: MedusaResponse,
  body: Json,
  store: { id: string; slug: string; sales_channel_id: string | null }
): Promise<boolean> {
  if (typeof body.collection_id === "string" && body.collection_id.trim()) {
    const check = await isSingleTaxonomyOwnedByStore(
      req.scope,
      "collections",
      body.collection_id.trim(),
      store.id,
      store.sales_channel_id
    )
    if (!check.found || !check.owned) {
      notFound(res, TAXONOMY_CONFIGS.collections.notFoundMessage)
      return false
    }
  }

  if (typeof body.type_id === "string" && body.type_id.trim()) {
    const check = await isSingleTaxonomyOwnedByStore(
      req.scope,
      "product-types",
      body.type_id.trim(),
      store.id,
      store.sales_channel_id
    )
    if (!check.found || !check.owned) {
      notFound(res, TAXONOMY_CONFIGS["product-types"].notFoundMessage)
      return false
    }
  }

  if (Array.isArray(body.tags) && body.tags.length > 0) {
    const tagIds = body.tags
      .map((entry) =>
        entry && typeof entry === "object"
          ? (entry as Json).id
          : typeof entry === "string"
            ? entry
            : null
      )
      .filter((v): v is string => typeof v === "string" && Boolean(v))

    if (tagIds.length > 0) {
      const allowed = new Set(
        await taxonomyIdsOwnedByStore(
          req.scope,
          "product-tags",
          store.id,
          store.sales_channel_id
        )
      )
      if (tagIds.some((tid) => !allowed.has(tid))) {
        notFound(res, TAXONOMY_CONFIGS["product-tags"].notFoundMessage)
        return false
      }
    }
  }

  if (Array.isArray(body.categories) && body.categories.length > 0) {
    const categoryIds = body.categories
      .map((entry) =>
        entry && typeof entry === "object"
          ? (entry as Json).id
          : typeof entry === "string"
            ? entry
            : null
      )
      .filter((v): v is string => typeof v === "string" && Boolean(v))

    if (categoryIds.length > 0) {
      const allowed = new Set(
        await taxonomyIdsOwnedByStore(
          req.scope,
          "product-categories",
          store.id,
          store.sales_channel_id
        )
      )
      if (categoryIds.some((cid) => !allowed.has(cid))) {
        notFound(res, TAXONOMY_CONFIGS["product-categories"].notFoundMessage)
        return false
      }
    }
  }

  return true
}

/**
 * Middleware validating that any collection/type/tag/category referenced when
 * creating or updating `/admin/products` belongs to the active store.
 */
export async function scopeAdminProductTaxonomyRefMiddleware(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  const method = req.method.toUpperCase()
  if (method !== "POST" && method !== "PATCH" && method !== "PUT") {
    return next()
  }
  const segments = adminPathSegments(req)
  if (segments[0] !== "products") return next()

  const ctx = await getAdminStoreContext(req)
  const store = ctx?.store
  if (!store) return next()

  const body = bodyOf(req)
  if (segments[1] === "batch") {
    const entries = [
      ...(Array.isArray(body.create) ? (body.create as Json[]) : []),
      ...(Array.isArray(body.update) ? (body.update as Json[]) : []),
    ]
    for (const entry of entries) {
      if (entry && typeof entry === "object") {
        const ok = await validateProductTaxonomyReferences(req, res, entry, store)
        if (!ok) return
      }
    }
    return next()
  }

  if (segments.length <= 2) {
    const ok = await validateProductTaxonomyReferences(req, res, body, store)
    if (!ok) return
  }
  return next()
}

function storeTaxonomyKindFromPath(pathname: string): TaxonomyKind | null {
  const clean = pathname.split("?")[0] || ""
  if (clean.startsWith("/store/collections")) return "collections"
  if (clean.startsWith("/store/product-categories")) return "product-categories"
  if (clean.startsWith("/store/product-tags")) return "product-tags"
  if (clean.startsWith("/store/product-types")) return "product-types"
  return null
}

/**
 * Storefront isolation for collections, categories, tags and types: when a
 * tenant is resolved, lists return only that store's taxonomies and detail
 * requests for another store's record answer 404.
 */
export async function enforceTenantTaxonomyScopeMiddleware(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  const tenant = (req as TenantScopedRequest).myshop_tenant
  if (!tenant) {
    return next()
  }

  const rawPath = (req.originalUrl || req.url || "").split("?")[0] || ""
  const kind = storeTaxonomyKindFromPath(rawPath)
  if (!kind) return next()

  const config = TAXONOMY_CONFIGS[kind]
  attachTaxonomyValueMask(res, kind)
  const prefix = `/store/${kind}`
  const rest = rawPath.slice(prefix.length).replace(/^\/+/, "")
  const id = rest.split("/").filter(Boolean)[0]

  if (id) {
    let decodedId: string
    try {
      decodedId = decodeURIComponent(id)
    } catch {
      return res
        .status(400)
        .json({ type: "invalid_data", message: "Identificador invalido." })
    }
    const check = await isSingleTaxonomyOwnedByStore(
      req.scope,
      kind,
      decodedId,
      tenant.id,
      tenant.sales_channel_id
    )
    if (check.found && !check.owned) {
      return notFound(res, config.notFoundMessage)
    }
    return next()
  }

  const allowed = await taxonomyIdsOwnedByStore(
    req.scope,
    kind,
    tenant.id,
    tenant.sales_channel_id
  )
  const nextQuery = cloneQuery(req)
  nextQuery.id = allowed.length > 0 ? allowed : [NO_MATCH_ID]
  setQueryObject(req, nextQuery)
  return next()
}
