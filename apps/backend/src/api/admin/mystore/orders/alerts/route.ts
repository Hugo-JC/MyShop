import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { getBackendEnv } from "../../../../../lib/env"
import {
  computeOrderCompletionPlan,
  formatOrderMoney,
  isWhatsAppChannelOrder,
  resolveStoreWhatsAppNumber,
  type OrderLifecycleSnapshot,
} from "../../../../../lib/order-lifecycle"
import { getAdminActorId, isStoreOwnedBy } from "../../../../../lib/store-ownership"
import { MYSHOP_MODULE } from "../../../../../modules/myshop"
import MyshopModuleService from "../../../../../modules/myshop/service"
import type { OrderAlertsQuerySchema } from "../../middlewares"

type AlertOrderRow = OrderLifecycleSnapshot & {
  email?: string | null
  sales_channel_id?: string | null
}

export async function GET(
  req: AuthenticatedMedusaRequest<unknown, OrderAlertsQuerySchema>,
  res: MedusaResponse
) {
  const actorId = getAdminActorId(req)
  if (!actorId) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Sessao invalida.")
  }

  const { store_id: requestedStoreId, since, limit = 15 } = req.validatedQuery || {}
  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)

  const stores = await myshopService.listMyshopStores(
    requestedStoreId
      ? { id: requestedStoreId, owner_user_id: actorId }
      : { owner_user_id: actorId },
    { select: ["id", "name", "slug", "owner_user_id", "sales_channel_id"], take: 25 }
  )

  const ownedStores = stores.filter((s) => isStoreOwnedBy(s, actorId))
  if (requestedStoreId && ownedStores.length === 0) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Loja nao encontrada.")
  }

  const salesChannelIds = ownedStores
    .map((s) => s.sales_channel_id)
    .filter((id): id is string => Boolean(id))

  if (salesChannelIds.length === 0) {
    return res.status(200).json({
      unseen_count: 0,
      pending_completion_count: 0,
      last_order_at: null,
      merchant_whatsapp_configured: false,
      new_orders: [],
      checked_at: new Date().toISOString(),
    })
  }

  // Check if merchant WhatsApp phone is configured on the primary/selected store.
  const targetStore = ownedStores[0]
  const [installation] = await myshopService.listThemeInstallations(
    { store_id: targetStore.id, status: "active" },
    { select: ["id", "settings_json"], take: 1 }
  )
  const merchantPhone = resolveStoreWhatsAppNumber(
    (installation?.settings_json as Record<string, unknown> | null) ?? null,
    getBackendEnv().WHATSAPP_DEFAULT_ORDER_PHONE
  )

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: orderRows } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "display_id",
      "status",
      "payment_status",
      "fulfillment_status",
      "total",
      "currency_code",
      "created_at",
      "sales_channel_id",
      "metadata",
      "shipping_address.first_name",
      "shipping_address.last_name",
      "shipping_address.phone",
      "shipping_address.city",
      "items.id",
      "items.quantity",
      "fulfillments.id",
      "fulfillments.shipped_at",
      "fulfillments.delivered_at",
      "fulfillments.canceled_at",
      "payment_collections.id",
      "payment_collections.payments.id",
      "payment_collections.payments.captured_at",
    ],
    filters: {
      sales_channel_id: salesChannelIds,
    },
    pagination: {
      take: Math.min(Math.max(Number.isFinite(Number(limit)) ? Math.trunc(Number(limit)) : 15, 1), 50),
      order: { created_at: "DESC" },
    },
  })

  const orders = (orderRows ?? []) as unknown as AlertOrderRow[]
  const sinceMs = since ? Date.parse(since) : NaN
  const hasValidSince = Number.isFinite(sinceMs)

  let pendingCompletionCount = 0
  let unseenCount = 0

  const mappedOrders = orders.map((order) => {
    const plan = computeOrderCompletionPlan(order)
    const isPendingCompletion = !plan.isCompleted && !plan.isCanceled
    if (isPendingCompletion) {
      pendingCompletionCount += 1
    }

    let createdAtIso: string | null = null
    let createdAtMs = NaN
    if (order.created_at) {
      const parsedDate = new Date(order.created_at)
      const ms = parsedDate.getTime()
      if (Number.isFinite(ms)) {
        createdAtIso = parsedDate.toISOString()
        createdAtMs = ms
      }
    }
    const isNew = hasValidSince
      ? Number.isFinite(createdAtMs) && createdAtMs > sinceMs
      : isPendingCompletion
    if (isNew) {
      unseenCount += 1
    }

    const customerName = [
      order.shipping_address?.first_name,
      order.shipping_address?.last_name,
    ]
      .filter(Boolean)
      .join(" ")
      .trim()

    return {
      id: order.id,
      display_id: order.display_id ?? null,
      channel: isWhatsAppChannelOrder(order) ? "whatsapp" : "storefront",
      stage: plan.stage,
      status: String(order.status ?? "pending"),
      payment_status: String(order.payment_status ?? "awaiting"),
      fulfillment_status: String(order.fulfillment_status ?? "not_fulfilled"),
      customer_name: customerName || "Cliente",
      customer_phone: order.shipping_address?.phone?.trim() || null,
      city: order.shipping_address?.city?.trim() || null,
      total: Number.isFinite(Number(order.total)) ? Number(order.total) : 0,
      total_formatted: formatOrderMoney(order.total, order.currency_code || "aoa"),
      currency_code: order.currency_code || "aoa",
      is_new: isNew,
      is_pending_completion: isPendingCompletion,
      created_at: createdAtIso,
    }
  })

  const lastOrderAt = mappedOrders[0]?.created_at ?? null

  return res.status(200).json({
    store_id: targetStore.id,
    unseen_count: unseenCount,
    pending_completion_count: pendingCompletionCount,
    last_order_at: lastOrderAt,
    merchant_whatsapp_configured: Boolean(merchantPhone),
    new_orders: mappedOrders.filter((o) => o.is_new || o.is_pending_completion).slice(0, 12),
    checked_at: new Date().toISOString(),
  })
}
