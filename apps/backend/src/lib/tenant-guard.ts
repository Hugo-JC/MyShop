import {
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { MYSHOP_MODULE } from "../modules/myshop"
import MyshopModuleService from "../modules/myshop/service"
import {
  ResolvedMyshopStore,
  resolveTenantBySlug,
} from "./tenant-resolution"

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

export function getTenantSlugFromRequest(req: MedusaRequest): string | undefined {
  const headerTenant = readHeaderValue(req, [
    "x-myshop-tenant",
    "x-mystore-tenant",
  ])
  if (headerTenant) {
    return headerTenant
  }
  const queryTenant = readQueryString(
    req.query as Record<string, unknown> | undefined,
    "tenant"
  )
  return queryTenant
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

  if (metaStoreId) {
    return metaStoreId === tenant.id
  }

  if (tenant.sales_channel_id && resource.sales_channel_id) {
    return resource.sales_channel_id === tenant.sales_channel_id
  }

  return !tenant.sales_channel_id
}

export async function resolveRequestTenant(
  req: MedusaRequest
): Promise<ResolvedMyshopStore | null> {
  const scoped = (req as TenantScopedRequest).myshop_tenant
  if (scoped) {
    return scoped
  }
  const rawSlug = getTenantSlugFromRequest(req)
  if (!rawSlug) {
    return null
  }
  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const resolved = await resolveTenantBySlug(myshopService, rawSlug)
  if (!resolved.ok) {
    return null
  }
  ;(req as TenantScopedRequest).myshop_tenant = resolved.store
  return resolved.store
}

/**
 * Resolves tenant context when `x-myshop-tenant` / `?tenant=` is supplied and
 * blocks explicit client-side sales_channel_id or store_id tampering.
 */
export async function storeTenantContextMiddleware(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  const rawSlug = getTenantSlugFromRequest(req)
  if (!rawSlug) {
    return next()
  }

  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const resolved = await resolveTenantBySlug(myshopService, rawSlug)

  if (!resolved.ok) {
    const status = resolved.status === "suspended" ? 403 : 404
    return res.status(status).json({
      type: resolved.status,
      message: resolved.message,
    })
  }

  const tenant = resolved.store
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

  const requestedChannels = [
    ...readQueryStringList(queryObj, "sales_channel_id"),
    ...(typeof bodyObj?.sales_channel_id === "string" &&
    bodyObj.sales_channel_id.trim()
      ? [bodyObj.sales_channel_id.trim()]
      : []),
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

export async function enforceTenantProductScopeMiddleware(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  const tenant = (req as TenantScopedRequest).myshop_tenant
  if (!tenant || !tenant.sales_channel_id) {
    return next()
  }

  if (req.params?.id) {
    const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({
      entity: "product",
      fields: ["id", "sales_channels.id"],
      filters: { id: req.params.id },
    })
    const product = data?.[0] as
      | { id: string; sales_channels?: { id?: string | null }[] }
      | undefined
    if (product) {
      const belongs = (product.sales_channels ?? []).some(
        (sc) => sc?.id === tenant.sales_channel_id
      )
      if (!belongs) {
        return res.status(404).json({
          type: "not_found",
          message: "Produto nao encontrado nesta loja.",
        })
      }
    }
    return next()
  }

  const queryObj = (req.query || {}) as Record<string, unknown>
  queryObj.sales_channel_id = [tenant.sales_channel_id]
  req.query = queryObj as MedusaRequest["query"]
  return next()
}

export function enforceTenantSearchScopeMiddleware(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  const tenant = (req as TenantScopedRequest).myshop_tenant
  if (!tenant || !tenant.sales_channel_id) {
    return next()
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

  if (req.method === "POST" && !req.params?.id) {
    const body =
      req.body && typeof req.body === "object"
        ? (req.body as Record<string, unknown>)
        : {}
    const metadata =
      body.metadata && typeof body.metadata === "object"
        ? (body.metadata as Record<string, unknown>)
        : {}

    req.body = {
      ...body,
      ...(tenant.sales_channel_id
        ? { sales_channel_id: tenant.sales_channel_id }
        : {}),
      metadata: {
        ...metadata,
        myshop_store_id: tenant.id,
        myshop_store_slug: tenant.slug,
      },
    }
    return next()
  }

  const cartId = req.params?.id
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

  const orderId = req.params?.id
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
