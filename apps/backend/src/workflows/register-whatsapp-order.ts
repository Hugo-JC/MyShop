import {
  addShippingMethodToCartWorkflow,
  completeCartWorkflow,
  createPaymentCollectionForCartWorkflow,
  createPaymentSessionsWorkflow,
  updateCartWorkflow,
} from "@medusajs/medusa/core-flows"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { withSingleflight } from "../lib/circuit-breaker"
import { buildCustomerWhatsAppOrderText } from "../lib/order-lifecycle"
import { normalizeWhatsAppDigits, tryNormalizeWhatsAppDigits } from "../lib/phone"
import { publishStoreEvent } from "../lib/realtime-events"

export type RegisterWhatsAppOrderInput = {
  cart_id: string
  store_id: string
  store_name: string
  store_sales_channel_id: string | null
  default_country_code: string
  merchant_whatsapp_phone: string | null
  customer_name: string
  customer_phone: string
  customer_email?: string | null
  address_line: string
  city: string
  province?: string | null
  delivery_notes?: string | null
}

export type RegisterWhatsAppOrderResult = {
  order_id: string
  display_id: number | string | null
  total: number
  currency_code: string
  status: string
  payment_status: string
  fulfillment_status: string
  whatsapp_phone: string | null
  whatsapp_message: string
  whatsapp_url: string | null
  registered_at: string
}

type CartGraphRow = {
  id: string
  email?: string | null
  region_id?: string | null
  sales_channel_id?: string | null
  currency_code?: string | null
  completed_at?: string | Date | null
  metadata?: Record<string, unknown> | null
  total?: number | null
  items?: Array<{
    id: string
    title?: string | null
    variant_title?: string | null
    quantity?: number | null
    unit_price?: number | null
    total?: number | null
  }> | null
  shipping_methods?: Array<{
    id: string
    shipping_option_id?: string | null
  }> | null
  payment_collection?: {
    id: string
    payment_sessions?: Array<{
      id: string
      provider_id?: string | null
      status?: string | null
    }> | null
  } | null
}

type OrderGraphRow = {
  id: string
  display_id?: number | string | null
  status?: string | null
  payment_status?: string | null
  fulfillment_status?: string | null
  total?: number | null
  currency_code?: string | null
  items?: Array<{
    title?: string | null
    variant_title?: string | null
    quantity?: number | null
    unit_price?: number | null
    total?: number | null
  }> | null
}

function splitFullName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) {
    return { firstName: "Cliente", lastName: "" }
  }
  if (parts.length === 1) {
    return { firstName: parts[0], lastName: "" }
  }
  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(" "),
  }
}

const executeWhatsAppCartOrderStep = createStep(
  "execute-whatsapp-cart-order",
  async (input: RegisterWhatsAppOrderInput, { container }) => {
    const response = await withSingleflight(
      `whatsapp-order:${input.cart_id}`,
      async (): Promise<RegisterWhatsAppOrderResult> => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const normalizedPhone = normalizeWhatsAppDigits(input.customer_phone)
    const { firstName, lastName } = splitFullName(input.customer_name)
    const countryCode = (input.default_country_code || "ao").trim().toLowerCase()

    const { data: carts } = await query.graph({
      entity: "cart",
      fields: [
        "id",
        "email",
        "region_id",
        "sales_channel_id",
        "currency_code",
        "completed_at",
        "metadata",
        "total",
        "items.id",
        "items.title",
        "items.variant_title",
        "items.quantity",
        "items.unit_price",
        "items.total",
        "shipping_methods.id",
        "shipping_methods.shipping_option_id",
        "payment_collection.id",
        "payment_collection.payment_sessions.id",
        "payment_collection.payment_sessions.provider_id",
        "payment_collection.payment_sessions.status",
      ],
      filters: { id: input.cart_id },
    })

    const cart = carts?.[0] as unknown as CartGraphRow | undefined
    if (!cart) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "Carrinho nao encontrado.")
    }

    if (
      (input.store_sales_channel_id &&
        cart.sales_channel_id &&
        cart.sales_channel_id !== input.store_sales_channel_id) ||
      (typeof cart.metadata?.whatsapp_store_id === "string" &&
        cart.metadata.whatsapp_store_id !== input.store_id)
    ) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "Carrinho nao encontrado.")
    }

    if (cart.completed_at) {
      throw new MedusaError(
        MedusaError.Types.CONFLICT,
        "Este carrinho ja foi finalizado."
      )
    }

    const items = cart.items ?? []
    if (items.length === 0) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "O carrinho esta vazio."
      )
    }

    const providedEmail = input.customer_email?.trim()
    const effectiveEmail =
      providedEmail ||
      (cart.email && !cart.email.endsWith(".myshop.local")
        ? cart.email.trim()
        : `wa-${normalizedPhone}@whatsapp.myshop.local`)

    const addressPayload = {
      first_name: firstName,
      last_name: lastName,
      phone: `+${normalizedPhone}`,
      address_1: input.address_line.trim(),
      city: input.city.trim(),
      province: input.province?.trim() || undefined,
      country_code: countryCode,
    }

    await updateCartWorkflow(container).run({
      input: {
        id: cart.id,
        email: effectiveEmail,
        shipping_address: addressPayload,
        billing_address: addressPayload,
        metadata: {
          ...(cart.metadata ?? {}),
          order_channel: "whatsapp",
          customer_phone_normalized: normalizedPhone,
          delivery_notes: input.delivery_notes?.trim() || null,
          merchant_alert_dispatched: false,
          whatsapp_store_id: input.store_id,
        },
      },
    })

    // Ensure a shipping method is attached when shipping options exist.
    if (!cart.shipping_methods || cart.shipping_methods.length === 0) {
      const { data: options } = await query.graph({
        entity: "shipping_option",
        fields: ["id", "name"],
        filters: cart.region_id
          ? { service_zone: { fulfillment_set: { id: { $ne: null } } } }
          : undefined,
      }).catch(() => ({ data: [] as Array<{ id?: string }> }))

      const firstOptionId = (options?.[0] as { id?: string } | undefined)?.id
      if (firstOptionId) {
        await addShippingMethodToCartWorkflow(container)
          .run({
            input: {
              cart_id: cart.id,
              options: [{ id: firstOptionId }],
            },
          })
          .catch(() => undefined)
      }
    }

    // Ensure a payment collection + default manual payment session exists.
    let paymentCollectionId = cart.payment_collection?.id ?? null
    if (!paymentCollectionId) {
      const { result: createdCollection } =
        await createPaymentCollectionForCartWorkflow(container).run({
          input: { cart_id: cart.id },
        })
      paymentCollectionId = createdCollection.id
    }

    const existingSessions = cart.payment_collection?.payment_sessions ?? []
    const hasPendingSession = existingSessions.some(
      (s) => s.status === "pending" || s.status === "authorized"
    )
    if (paymentCollectionId && !hasPendingSession) {
      await createPaymentSessionsWorkflow(container).run({
        input: {
          payment_collection_id: paymentCollectionId,
          provider_id: "pp_system_default",
          data: {
            channel: "whatsapp",
            customer_phone: `+${normalizedPhone}`,
          },
        },
      })
    }

    // Complete cart -> creates a real Medusa Order in the store's sales channel.
    const { result: completed } = await completeCartWorkflow(container).run({
      input: { id: cart.id },
    })

    if (completed.type !== "order" || !completed.order?.id) {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        "Nao foi possivel registar o pedido neste momento. Tente novamente."
      )
    }

    const orderId = completed.order.id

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
        "items.title",
        "items.variant_title",
        "items.quantity",
        "items.unit_price",
        "items.total",
      ],
      filters: { id: orderId },
    })

    const order = (orderRows?.[0] as unknown as OrderGraphRow | undefined) ?? {
      id: orderId,
      display_id: null,
      status: "pending",
      payment_status: "awaiting",
      fulfillment_status: "not_fulfilled",
      total: Number(cart.total ?? 0),
      currency_code: cart.currency_code ?? "aoa",
      items: items.map((item) => ({
        title: item.title,
        variant_title: item.variant_title,
        quantity: item.quantity,
        unit_price: item.unit_price,
        total: item.total,
      })),
    }

    // Immediately alert open Admin dashboards via SSE with deterministic ID for deduplication.
    publishStoreEvent({
      id: `order-placed:${order.id}`,
      storeId: input.store_id,
      type: "order.placed",
      entityId: order.id,
    })

    const orderRef = order.display_id ? `#${order.display_id}` : order.id
    const merchantDigits = tryNormalizeWhatsAppDigits(input.merchant_whatsapp_phone)
    const built = buildCustomerWhatsAppOrderText({
      storeName: input.store_name,
      orderRef,
      customerName: input.customer_name.trim(),
      customerPhone: `+${normalizedPhone}`,
      customerEmail: providedEmail || null,
      addressLine: input.address_line.trim(),
      city: input.city.trim(),
      province: input.province?.trim() || null,
      deliveryNotes: input.delivery_notes?.trim() || null,
      currencyCode: order.currency_code || cart.currency_code || "aoa",
      total: typeof order.total === "number" ? order.total : Number(cart.total ?? 0),
      items: (order.items ?? items).map((item) => ({
        title: item.title || "Produto",
        variantTitle: item.variant_title || null,
        quantity: Number(item.quantity ?? 1),
        unitPrice: typeof item.unit_price === "number" ? item.unit_price : null,
        total: typeof item.total === "number" ? item.total : null,
      })),
    })

    const response: RegisterWhatsAppOrderResult = {
      order_id: order.id,
      display_id: order.display_id ?? null,
      total: typeof order.total === "number" ? order.total : Number(cart.total ?? 0),
      currency_code: order.currency_code || cart.currency_code || "aoa",
      status: String(order.status ?? "pending"),
      payment_status: String(order.payment_status ?? "awaiting"),
      fulfillment_status: String(order.fulfillment_status ?? "not_fulfilled"),
      whatsapp_phone: merchantDigits,
      whatsapp_message: built.message,
      whatsapp_url: built.buildLink(merchantDigits),
      registered_at: new Date().toISOString(),
    }

    return response
      }
    )

    return new StepResponse(response)
  }
)

export const registerWhatsAppOrderWorkflow = createWorkflow(
  "register-whatsapp-order",
  function (input: RegisterWhatsAppOrderInput) {
    const result = executeWhatsAppCartOrderStep(input)
    return new WorkflowResponse(result)
  }
)
