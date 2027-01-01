import {
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { MYSHOP_MODULE } from "../modules/myshop"
import MyshopModuleService from "../modules/myshop/service"
import { normalizeSafeHost } from "./security"
import {
  ResolvedMyshopStore,
  resolveTenantByHost,
  resolveTenantBySlug,
} from "./tenant-resolution"
import { normalizeStoreSlug } from "./tenant-slug"

export type TenantScopedRequest = MedusaRequest & {
  myshop_tenant?: ResolvedMyshopStore
}

function readHeaderValue(
  req: MedusaRequest,
  names: string[]
): string | undefined {
  for (const name of names) {
    const val = req.headers[name]
    if (typeof val === "string" && val.trim()) {
      return val.trim()
    }
    if (Array.isArray(val) && val[0]?.trim()) {
      return val[0].trim()
    }
  }
  return undefined
}

function readQueryString(
  query: Record<string, unknown> | undefined,
  key: string
): string | undefined {
  const val = query?.[key]
  if (typeof val === "string" && val.trim()) {
    return val.trim()
  }
  if (Array.isArray(val) && typeof val[0] === "string" && val[0].trim()) {
    return val[0].trim()
  }
  return undefined
}

function readQueryStringList(
  query: Record<string, unknown> | undefined,
  key: string
): string[] {
  const val = query?.[key]
  if (typeof val === "string" && val.trim()) {
    return [val.trim()]
  }
  if (Array.isArray(val)) {
    return val
      .filter((entry): entry is string => typeof entry === "string")
      .map((entry) => entry.trim())
      .filter(Boolean)
  }
  return []
}

function extractResourceIdAfterPrefix(
  req: MedusaRequest,
  prefix: string
): string | null {
  if (req.params?.id) {
    return req.params.id
  }
  const rawPath = (req.path || req.originalUrl || "").split("?")[0]
  if (!rawPath.startsWith(prefix)) {
    return null
  }
  const rest = rawPath.slice(prefix.length).replace(/^\/+/, "")
  if (!rest) {
    return null
  }
  const [segment] = rest.split("/")
  if (!segment) {
    return null
  }
  try {
    return decodeURIComponent(segment)
  } catch {
    return segment
  }
}

function isExactResourceCollectionPost(
  req: MedusaRequest,
  collectionPath: string
): boolean {
  if (req.method !== "POST") {
    return false
  }
  const rawPath = (req.path || req.originalUrl || "").split("?")[0].replace(/\/+$/, "")
  return rawPath === collectionPath
}

export function getTenantSlugFromRequest(req: MedusaRequest): {
  slug?: string
  conflict?: boolean
} {
  const headerTenant = readHeaderValue(req, [
    "x-myshop-tenant",
    "x-mystore-tenant",
  ])
  const queryTenant = readQueryString(
    req.query as Record<string, unknown> | undefined,
    "tenant"
  )

  if (headerTenant && queryTenant) {
    if (normalizeStoreSlug(headerTenant) !== normalizeStoreSlug(queryTenant)) {
      return { conflict: true }
    }
  }

  return {
    slug: headerTenant || queryTenant,
    conflict: false,
  }
}

export function isResourceOwnedByTenant(
  resource: {
    sales_channel_id?: string | null
    metadata?: Record<string, unknown> | null
  },
  tenant: ResolvedMyshopStore
): boolean {
  const metaStoreId =
    typeof resource.metadata?.myshop_store_id === "string"
      ? resource.metadata.myshop_store_id
      : null

  if (metaStoreId && metaStoreId !== tenant.id) {
    return false
  }

  if (tenant.sales_channel_id && resource.sales_channel_id) {
    return resource.sales_channel_id === tenant.sales_channel_id
  }

  if (metaStoreId) {
    return metaStoreId === tenant.id
  }

  return false
}

export async function resolveRequestTenant(
  req: MedusaRequest
): Promise<ResolvedMyshopStore | null> {
  const scoped = (req as TenantScopedRequest).myshop_tenant
  if (scoped) {
    return scoped
  }
  const { slug: rawSlug, conflict } = getTenantSlugFromRequest(req)
  if (conflict) {
    return null
  }
  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)

  if (rawSlug) {
    const resolved = await resolveTenantBySlug(myshopService, rawSlug, {
      scope: req.scope,
    })
    if (!resolved.ok) {
      return null
    }
    ;(req as TenantScopedRequest).myshop_tenant = resolved.store
    return resolved.store
  }

  const host = normalizeSafeHost(
    (req.headers["x-forwarded-host"] as string | undefined) ||
      (req.headers.host as string | undefined)
  )
  if (host) {
    const resolvedByHost = await resolveTenantByHost(myshopService, host, {
      scope: req.scope,
    })
    if (resolvedByHost.ok) {
      ;(req as TenantScopedRequest).myshop_tenant = resolvedByHost.store
      return resolvedByHost.store
    }
  }

  return null
}

/**
 * Resolves tenant context when `x-myshop-tenant` / `?tenant=` is supplied and
 * blocks explicit client-side sales_channel_id, store_id, or header/query conflicts.
 */
export async function storeTenantContextMiddleware(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  const rawPath = (req.path || req.originalUrl || "").split("?")[0]
  if (rawPath.startsWith("/store/myshop/webhooks/")) {
    return next()
  }

  const { slug: rawSlug, conflict } = getTenantSlugFromRequest(req)
  if (conflict) {
    return res.status(403).json({
      type: "cross_tenant_forbidden",
      message: "Tenant solicitado nao corresponde ao contexto do pedido.",
    })
  }

  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
  let tenant: ResolvedMyshopStore | null = null

  if (rawSlug) {
    const resolved = await resolveTenantBySlug(myshopService, rawSlug, {
      scope: req.scope,
    })

    if (!resolved.ok) {
      const status =
        resolved.status === "suspended" || resolved.status === "channel_conflict"
          ? 403
          : 404
      return res.status(status).json({
        type: resolved.status,
        message: resolved.message,
      })
    }
    tenant = resolved.store
  } else {
    const host = normalizeSafeHost(
      (req.headers["x-forwarded-host"] as string | undefined) ||
        (req.headers.host as string | undefined)
    )
    if (host) {
      const resolvedByHost = await resolveTenantByHost(myshopService, host, {
        scope: req.scope,
      })
      if (resolvedByHost.ok) {
        tenant = resolvedByHost.store
      }
    }
  }

  if (!tenant) {
    return next()
  }

  ;(req as TenantScopedRequest).myshop_tenant = tenant

  const queryObj = (req.query || {}) as Record<string, unknown>
  const bodyObj =
    req.body && typeof req.body === "object"
      ? (req.body as Record<string, unknown>)
      : undefined

  const clientStoreId =
    readQueryString(queryObj, "store_id") ||
    (typeof bodyObj?.store_id === "string" ? bodyObj.store_id.trim() : undefined)
  if (clientStoreId && clientStoreId !== tenant.id) {
    return res.status(403).json({
      type: "cross_tenant_forbidden",
      message: "Identificador de loja nao corresponde ao tenant ativo.",
    })
  }

  const bodyChannelIds = Array.isArray(bodyObj?.sales_channel_ids)
    ? bodyObj.sales_channel_ids
        .filter((id): id is string => typeof id === "string")
        .map((id) => id.trim())
        .filter(Boolean)
    : []
  const requestedChannels = [
    ...readQueryStringList(queryObj, "sales_channel_id"),
    ...readQueryStringList(queryObj, "sales_channel_ids"),
    ...(typeof bodyObj?.sales_channel_id === "string" &&
    bodyObj.sales_channel_id.trim()
      ? [bodyObj.sales_channel_id.trim()]
      : []),
    ...bodyChannelIds,
  ]
  if (
    tenant.sales_channel_id &&
    requestedChannels.some((id) => id !== tenant.sales_channel_id)
  ) {
    return res.status(403).json({
      type: "cross_tenant_forbidden",
      message: "Canal de vendas nao pertence ao tenant ativo.",
    })
  }

  return next()
}

/**
 * Fail-closed tenant guard for strictly tenant-owned endpoints (wishlists, etc.).
 */
export async function requireTenantContextMiddleware(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  const tenant = await resolveRequestTenant(req)
  if (!tenant) {
    return res.status(404).json({
      type: "tenant_required",
      message: "Loja ativa obrigatoria para esta operacao.",
    })
  }
  if (!tenant.sales_channel_id) {
    return res.status(503).json({
      type: "tenant_not_configured",
      message: `A loja '${tenant.slug}' nao possui canal de vendas configurado.`,
    })
  }
  return next()
}

export async function enforceTenantProductScopeMiddleware(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  const tenant = (req as TenantScopedRequest).myshop_tenant
  if (!tenant) {
    return next()
  }

  if (!tenant.sales_channel_id) {
    return res.status(503).json({
      type: "tenant_not_configured",
      message: `A loja '${tenant.slug}' nao possui canal de vendas configurado.`,
    })
  }

  const productId = extractResourceIdAfterPrefix(req, "/store/products")
  if (productId) {
    const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({
      entity: "product",
      fields: ["id", "sales_channels.id"],
      filters: { id: productId },
    })
    const product = data?.[0] as
      | { id: string; sales_channels?: { id?: string | null }[] }
      | undefined
    if (product) {
      const channels = product.sales_channels ?? []
      const belongs =
        channels.length === 1 &&
        channels[0]?.id === tenant.sales_channel_id
      if (!belongs) {
        return res.status(404).json({
          type: "not_found",
          message: "Produto nao encontrado nesta loja.",
        })
      }
    }
    return next()
  }

  const queryObj: Record<string, unknown> = Object.assign(
    Object.create(null) as Record<string, unknown>,
    req.query && typeof req.query === "object" ? req.query : {}
  )
  queryObj.sales_channel_id = [tenant.sales_channel_id]
  Object.defineProperty(req, "query", {
    value: queryObj,
    writable: true,
    configurable: true,
    enumerable: true,
  })
  return next()
}

export function enforceTenantSearchScopeMiddleware(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  const tenant = (req as TenantScopedRequest).myshop_tenant
  if (!tenant) {
    return next()
  }

  if (!tenant.sales_channel_id) {
    return res.status(503).json({
      type: "tenant_not_configured",
      message: `A loja '${tenant.slug}' nao possui canal de vendas configurado.`,
    })
  }

  const body =
    req.body && typeof req.body === "object"
      ? (req.body as Record<string, unknown>)
      : {}
  const filters =
    body.filters && typeof body.filters === "object"
      ? (body.filters as Record<string, unknown>)
      : {}

  const requestedChannelFilter = filters.sales_channel_ids
  if (requestedChannelFilter !== undefined) {
    const requested = Array.isArray(requestedChannelFilter)
      ? requestedChannelFilter.map(String)
      : [String(requestedChannelFilter)]
    if (requested.some((id) => id !== tenant.sales_channel_id)) {
      return res.status(403).json({
        type: "cross_tenant_forbidden",
        message: "Filtro de canal de vendas invalido para este tenant.",
      })
    }
  }

  req.body = {
    ...body,
    filters: {
      ...filters,
      sales_channel_ids: [tenant.sales_channel_id],
    },
  }
  return next()
}

export async function enforceTenantCartScopeMiddleware(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  const tenant = (req as TenantScopedRequest).myshop_tenant
  if (!tenant) {
    return next()
  }

  if (isExactResourceCollectionPost(req, "/store/carts")) {
    if (!tenant.sales_channel_id) {
      return res.status(503).json({
        type: "tenant_not_configured",
        message: `A loja '${tenant.slug}' nao possui canal de vendas configurado.`,
      })
    }

    const body =
      req.body && typeof req.body === "object"
        ? (req.body as Record<string, unknown>)
        : {}
    const metadata =
      body.metadata &&
      typeof body.metadata === "object" &&
      !Array.isArray(body.metadata)
        ? (body.metadata as Record<string, unknown>)
        : {}

    req.body = {
      ...body,
      sales_channel_id: tenant.sales_channel_id,
      metadata: {
        ...metadata,
        myshop_store_id: tenant.id,
        myshop_store_slug: tenant.slug,
      },
    }
    return next()
  }

  const cartId = extractResourceIdAfterPrefix(req, "/store/carts")
  if (!cartId) {
    return next()
  }

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "cart",
    fields: ["id", "sales_channel_id", "metadata"],
    filters: { id: cartId },
  })

  const cart = data?.[0] as
    | {
        id: string
        sales_channel_id?: string | null
        metadata?: Record<string, unknown> | null
      }
    | undefined

  if (cart && !isResourceOwnedByTenant(cart, tenant)) {
    return res.status(403).json({
      type: "cross_tenant_cart_forbidden",
      message: "Este carrinho pertence a outra loja.",
    })
  }

  if (req.method === "POST" || req.method === "PATCH" || req.method === "PUT") {
    const body =
      req.body && typeof req.body === "object"
        ? (req.body as Record<string, unknown>)
        : undefined
    if (body) {
      const sanitized: Record<string, unknown> = { ...body }
      delete sanitized.sales_channel_id
      if (
        sanitized.metadata &&
        typeof sanitized.metadata === "object" &&
        !Array.isArray(sanitized.metadata)
      ) {
        const cleanMeta: Record<string, unknown> = {}
        for (const [k, v] of Object.entries(
          sanitized.metadata as Record<string, unknown>
        )) {
          if (!k.startsWith("myshop_") && !k.startsWith("mystore_")) {
            cleanMeta[k] = v
          }
        }
        sanitized.metadata = {
          ...cleanMeta,
          myshop_store_id: tenant.id,
          myshop_store_slug: tenant.slug,
        }
      } else if (sanitized.metadata !== undefined) {
        delete sanitized.metadata
      }
      req.body = sanitized
    }
  }

  return next()
}

export async function enforceTenantOrderScopeMiddleware(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  const tenant = (req as TenantScopedRequest).myshop_tenant
  if (!tenant) {
    return next()
  }

  const orderId = extractResourceIdAfterPrefix(req, "/store/orders")
  if (orderId) {
    const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({
      entity: "order",
      fields: ["id", "sales_channel_id", "metadata"],
      filters: { id: orderId },
    })

    const order = data?.[0] as
      | {
          id: string
          sales_channel_id?: string | null
          metadata?: Record<string, unknown> | null
        }
      | undefined

    if (order && !isResourceOwnedByTenant(order, tenant)) {
      return res.status(403).json({
        type: "cross_tenant_order_forbidden",
        message: "Esta encomenda pertence a outra loja.",
      })
    }
    return next()
  }

  if (req.method === "GET") {
    const originalJson = res.json.bind(res)
    res.json = ((payload: unknown) => {
      if (
        payload &&
        typeof payload === "object" &&
        "orders" in payload &&
        Array.isArray((payload as { orders?: unknown[] }).orders)
      ) {
        const orders = (
          payload as {
            orders: {
              sales_channel_id?: string | null
              metadata?: Record<string, unknown> | null
            }[]
          }
        ).orders
        const filtered = orders.filter((order) =>
          isResourceOwnedByTenant(order, tenant)
        )
        return originalJson({
          ...(payload as Record<string, unknown>),
          orders: filtered,
          count: filtered.length,
        })
      }
      return originalJson(payload)
    }) as MedusaResponse["json"]
  }

  return next()
}
