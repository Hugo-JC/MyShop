import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { getBackendEnv, isWhatsAppConfigured } from "../../../../../../lib/env"
import {
  buildOrderReceiptNotificationData,
  formatWhatsAppRecipient,
  type OrderReceiptSource,
} from "../../../../../../lib/notifications"
import { getAdminActorId } from "../../../../../../lib/store-ownership"
import { resolveTenantBySlug } from "../../../../../../lib/tenant-resolution"
import { MYSHOP_MODULE } from "../../../../../../modules/myshop"
import MyshopModuleService from "../../../../../../modules/myshop/service"
import { createAdminNotificationWorkflow } from "../../../../../../workflows/mcp-mutations"
import type { NotifyOrderSchema } from "../../../middlewares"

type OrderNotifyRow = OrderReceiptSource & {
  email?: string | null
  sales_channel_id?: string | null
  shipping_address?: (OrderReceiptSource["shipping_address"] & {
    phone?: string | null
  }) | null
  billing_address?: {
    phone?: string | null
  } | null
}

function buildStorefrontReceiptUrl(
  storeSlug: string,
  countryCode: string,
  orderId: string
): string | undefined {
  const baseUrl = getBackendEnv().STOREFRONT_URL?.trim().replace(/\/+$/, "")
  if (!baseUrl || !/^https?:\/\//i.test(baseUrl)) {
    return undefined
  }
  const safeSlug = encodeURIComponent(storeSlug.trim().toLowerCase())
  const safeCountry = encodeURIComponent((countryCode || "ao").trim().toLowerCase())
  const safeOrderId = encodeURIComponent(orderId)
  return `${baseUrl}/${safeSlug}/${safeCountry}/order/${safeOrderId}/confirmed`
}

export async function POST(
  req: AuthenticatedMedusaRequest<NotifyOrderSchema>,
  res: MedusaResponse
) {
  const orderId = req.params.id
  const { channel, template, to } = req.validatedBody

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const { data: orders } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "display_id",
      "email",
      "total",
      "subtotal",
      "shipping_total",
      "discount_total",
      "currency_code",
      "payment_status",
      "created_at",
      "sales_channel_id",
      "shipping_address.first_name",
      "shipping_address.last_name",
      "shipping_address.phone",
      "shipping_address.address_1",
      "shipping_address.address_2",
      "shipping_address.city",
      "shipping_address.province",
      "shipping_address.country_code",
      "billing_address.phone",
      "items.title",
      "items.quantity",
      "items.unit_price",
      "items.total",
      "payment_collections.payment_sessions.provider_id",
      "payment_collections.payment_sessions.data",
    ],
    filters: { id: orderId },
  })

  const order = orders?.[0] as unknown as OrderNotifyRow | undefined

  if (!order) {
    return res.status(404).json({ error: "Encomenda nao encontrada." })
  }

  const actorId = getAdminActorId(req)
  if (!actorId) {
    return res.status(401).json({ error: "Sessao invalida." })
  }
  if (!order.sales_channel_id) {
    return res.status(404).json({ error: "Encomenda nao encontrada." })
  }
  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const [store] = await myshopService.listMyshopStores(
    { sales_channel_id: order.sales_channel_id, owner_user_id: actorId },
    {
      select: ["id", "name", "slug", "owner_user_id", "default_country_code"],
      take: 1,
    }
  )
  if (!store || store.owner_user_id !== actorId) {
    return res.status(404).json({ error: "Encomenda nao encontrada." })
  }
  const tenant = await resolveTenantBySlug(myshopService, store.slug, {
    scope: req.scope,
  })
  if (!tenant.ok || tenant.store.id !== store.id) {
    return res.status(404).json({ error: "Encomenda nao encontrada." })
  }

  const rawRecipient =
    to?.trim() ||
    (channel === "whatsapp"
      ? order.shipping_address?.phone?.trim() || order.billing_address?.phone?.trim()
      : order.email?.trim())

  if (!rawRecipient) {
    return res.status(400).json({
      error:
        channel === "whatsapp"
          ? "A encomenda nao possui numero de telefone/WhatsApp."
          : "A encomenda nao possui endereco de email.",
    })
  }

  const recipient =
    channel === "whatsapp" ? formatWhatsAppRecipient(rawRecipient) : rawRecipient

  const storeName = store.name || "MyShop"
  const receiptUrl = buildStorefrontReceiptUrl(
    store.slug,
    store.default_country_code || "ao",
    order.id
  )
  const payloadData = buildOrderReceiptNotificationData(order, storeName, {
    receiptUrl,
  })

  const { result: sent } = await createAdminNotificationWorkflow(req.scope).run({
    input: {
      to: recipient,
      channel,
      template,
      data: payloadData as unknown as Record<string, unknown>,
    },
  })

  const deliveryMode: "live" | "logged" =
    channel === "whatsapp"
      ? isWhatsAppConfigured()
        ? "live"
        : "logged"
      : "live"

  return res.status(200).json({
    ok: true,
    channel,
    template,
    recipient,
    mode: deliveryMode,
    receipt_reference: payloadData.receiptReference,
    sent_at: new Date().toISOString(),
    notification: sent,
  })
}