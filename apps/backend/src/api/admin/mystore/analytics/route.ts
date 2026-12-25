import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  AnalyticsOrderInput,
  AnalyticsRange,
  computeStoreAnalytics,
  getAnalyticsDateWindow,
} from "../../../../lib/admin-analytics"
import { MYSHOP_MODULE } from "../../../../modules/myshop"
import MyshopModuleService from "../../../../modules/myshop/service"
import { resolveTenantBySlug } from "../../../../lib/tenant-resolution"
import type { AnalyticsQuerySchema } from "../middlewares"
import { getAdminActorId } from "../../../../lib/store-ownership"

const ORDER_PAGE_SIZE = 250
const MAX_ORDERS_SCAN = 5000

const ORDER_ANALYTICS_FIELDS = [
  "id",
  "display_id",
  "status",
  "payment_status",
  "currency_code",
  "total",
  "subtotal",
  "item_subtotal",
  "discount_total",
  "shipping_total",
  "tax_total",
  "sales_channel_id",
  "metadata",
  "created_at",
  "items.id",
  "items.product_id",
  "items.title",
  "items.quantity",
  "items.unit_price",
  "items.total",
]

type QueryGraph = {
  graph: (params: {
    entity: string
    fields: string[]
    filters?: Record<string, unknown>
    pagination?: { skip?: number; take?: number; order?: Record<string, "ASC" | "DESC"> }
  }) => Promise<{ data?: unknown[]; metadata?: { count?: number } }>
}

export async function GET(
  req: AuthenticatedMedusaRequest<unknown, AnalyticsQuerySchema>,
  res: MedusaResponse
) {
  const queryParams = req.validatedQuery || {}
  const range: AnalyticsRange = queryParams.range ?? "30d"
  const currency = (queryParams.currency ?? "AOA").toUpperCase()
  const requestedStoreId = queryParams.store_id?.trim() || ""

  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const stores = await myshopService.listMyshopStores(
    { owner_user_id: getAdminActorId(req) ?? "__no_owner__" },
    { order: { created_at: "DESC" }, take: 100 }
  )

  const selectedStore =
    requestedStoreId && requestedStoreId !== "all"
      ? (stores.find((s) => s.id === requestedStoreId) ?? null)
      : null

  if (requestedStoreId && requestedStoreId !== "all" && !selectedStore) {
    return res.status(404).json({
      type: "not_found",
      message: "Loja não encontrada.",
    })
  }

  const tenantChecks = await Promise.all(
    stores.map((store) =>
      resolveTenantBySlug(myshopService, store.slug, {
        allowSuspended: true,
        scope: req.scope,
      })
    )
  )
  if (
    tenantChecks.some(
      (tenant, index) => !tenant.ok || tenant.store.id !== stores[index].id
    )
  ) {
    return res.status(409).json({
      type: "store_channel_conflict",
      message:
        "Uma ou mais lojas precisam de um canal de vendas exclusivo antes de consultar os dados.",
    })
  }

  const salesChannelIds = Array.from(
    new Set(
      stores
        .map((store) => store.sales_channel_id)
        .filter((id): id is string => Boolean(id))
    )
  )

  const now = new Date()
  const { previousStart, currentEnd } = getAnalyticsDateWindow(range, now)
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY) as QueryGraph

  const channelNamesById: Record<string, string> = {}
  for (const store of stores) {
    if (store.sales_channel_id) {
      channelNamesById[store.sales_channel_id] = store.name
    }
  }

  const orderFilters: Record<string, unknown> = {
    created_at: {
      $gte: previousStart.toISOString(),
      $lt: currentEnd.toISOString(),
    },
  }

  const selectedChannelIds = selectedStore
    ? selectedStore.sales_channel_id
      ? [selectedStore.sales_channel_id]
      : []
    : salesChannelIds
  const shouldQueryOrders = selectedChannelIds.length > 0
  if (shouldQueryOrders) {
    orderFilters.sales_channel_id = selectedChannelIds
  }

  const collectedOrders: AnalyticsOrderInput[] = []
  let truncated = false

  if (shouldQueryOrders) {
    let skip = 0
    while (skip < MAX_ORDERS_SCAN) {
      const { data, metadata } = await query.graph({
        entity: "order",
        fields: ORDER_ANALYTICS_FIELDS,
        filters: orderFilters,
        pagination: {
          skip,
          take: ORDER_PAGE_SIZE,
          order: { created_at: "DESC" },
        },
      })

      const page = (data ?? []) as AnalyticsOrderInput[]
      collectedOrders.push(...page)

      const totalCount = metadata?.count
      if (page.length < ORDER_PAGE_SIZE) {
        break
      }
      skip += page.length
      if (typeof totalCount === "number" && skip >= totalCount) {
        break
      }
      if (skip >= MAX_ORDERS_SCAN) {
        truncated = true
      }
    }
  }

  const analytics = computeStoreAnalytics({
    orders: collectedOrders,
    range,
    currency,
    channelNamesById,
    now,
  })

  res.setHeader("Cache-Control", "private, no-store, max-age=0")
  return res.status(200).json({
    store: selectedStore
      ? {
          id: selectedStore.id,
          name: selectedStore.name,
          slug: selectedStore.slug,
          status: selectedStore.status,
          primary_domain: selectedStore.primary_domain,
          sales_channel_id: selectedStore.sales_channel_id ?? null,
        }
      : null,
    scope: selectedStore ? "store" : "all",
    truncated,
    ...analytics,
  })
}
