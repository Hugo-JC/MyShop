import {
  capturePaymentWorkflow,
  completeOrderWorkflow,
  createOrderFulfillmentWorkflow,
  createOrderShipmentWorkflow,
  markOrderFulfillmentAsDeliveredWorkflow,
  updateOrderWorkflow,
} from "@medusajs/medusa/core-flows"
import {
  ContainerRegistrationKeys,
  MedusaError,
  Modules,
} from "@medusajs/framework/utils"
import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { withSingleflight } from "../lib/circuit-breaker"
import {
  computeOrderCompletionPlan,
  type OrderLifecycleSnapshot,
} from "../lib/order-lifecycle"
import { publishStoreEvent } from "../lib/realtime-events"

export type CompleteWhatsAppOrderInput = {
  order_id: string
  store_id: string
  store_name: string
  actor_id: string
  notify_customer?: boolean
  tracking_number?: string | null
  note?: string | null
}

export type CompleteWhatsAppOrderResult = {
  order_id: string
  display_id: number | string | null
  already_completed: boolean
  steps_executed: string[]
  status: string
  payment_status: string
  fulfillment_status: string
  completed_at: string
}

type FullOrderRow = OrderLifecycleSnapshot & {
  email?: string | null
  items?: Array<{
    id: string
    title?: string | null
    quantity?: number | null
  }> | null
  fulfillments?: Array<{
    id: string
    shipped_at?: string | Date | null
    delivered_at?: string | Date | null
    canceled_at?: string | Date | null
    items?: Array<{
      line_item_id?: string | null
      quantity?: number | null
    }> | null
  }> | null
}

const ORDER_FIELDS = [
  "id",
  "display_id",
  "email",
  "status",
  "payment_status",
  "fulfillment_status",
  "total",
  "currency_code",
  "metadata",
  "shipping_address.first_name",
  "shipping_address.last_name",
  "shipping_address.phone",
  "shipping_address.address_1",
  "shipping_address.city",
  "shipping_address.province",
  "items.id",
  "items.title",
  "items.quantity",
  "fulfillments.id",
  "fulfillments.shipped_at",
  "fulfillments.delivered_at",
  "fulfillments.canceled_at",
  "fulfillments.items.line_item_id",
  "fulfillments.items.quantity",
  "payment_collections.id",
  "payment_collections.status",
  "payment_collections.amount",
  "payment_collections.payments.id",
  "payment_collections.payments.provider_id",
  "payment_collections.payments.captured_at",
  "payment_collections.payments.amount",
]

const executeCompleteOrderStep = createStep(
  "execute-complete-whatsapp-order",
  async (input: CompleteWhatsAppOrderInput, { container }) => {
    const result = await withSingleflight(
      `complete-order:${input.order_id}`,
      async (): Promise<CompleteWhatsAppOrderResult> => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

    const loadOrder = async (): Promise<FullOrderRow | undefined> => {
      const { data } = await query.graph({
        entity: "order",
        fields: ORDER_FIELDS,
        filters: { id: input.order_id },
      })
      return data?.[0] as unknown as FullOrderRow | undefined
    }

    let order = await loadOrder()
    if (!order) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "Pedido nao encontrado.")
    }

    const plan = computeOrderCompletionPlan(order)
    if (plan.isCanceled) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Nao e possivel concluir um pedido cancelado."
      )
    }

    const stepsExecuted: string[] = []
    const alreadyCompleted =
      plan.isCompleted && plan.isPaid && plan.isDelivered

    if (alreadyCompleted && !plan.needsPaymentCapture && !plan.needsFulfillment && !plan.needsShipment && !plan.needsDeliveryMark && !plan.needsOrderComplete) {
      const existingCompletedAt =
        typeof order.metadata?.auto_completed_at === "string"
          ? order.metadata.auto_completed_at
          : new Date().toISOString()
      return {
        order_id: order.id,
        display_id: order.display_id ?? null,
        already_completed: true,
        steps_executed: [],
        status: String(order.status ?? "completed"),
        payment_status: String(order.payment_status ?? "captured"),
        fulfillment_status: String(order.fulfillment_status ?? "delivered"),
        completed_at: existingCompletedAt,
      }
    }

    // 1. Capture pending payments (marks order as Paid).
    if (plan.needsPaymentCapture) {
      for (const paymentId of plan.pendingPaymentIds) {
        await capturePaymentWorkflow(container).run({
          input: {
            payment_id: paymentId,
            captured_by: input.actor_id,
          },
        })
        stepsExecuted.push(`payment_captured:${paymentId}`)
      }
    }

    // 2. Create fulfillment if none exists yet.
    if (plan.needsFulfillment) {
      const itemsPayload = (order.items ?? [])
        .filter((item) => Boolean(item.id) && Number(item.quantity ?? 0) > 0)
        .map((item) => ({
          id: item.id,
          quantity: Number(item.quantity ?? 1),
        }))

      if (itemsPayload.length > 0) {
        await createOrderFulfillmentWorkflow(container).run({
          input: {
            order_id: order.id,
            items: itemsPayload,
            created_by: input.actor_id,
            no_notification: true,
          },
        })
        stepsExecuted.push("fulfillment_created")
        order = (await loadOrder()) ?? order
      }
    }

    // 3. Mark active fulfillments as shipped when not yet shipped.
    const postFulfillPlan = computeOrderCompletionPlan(order)
    const activeFulfillments = (order.fulfillments ?? []).filter(
      (f) => Boolean(f.id) && !f.canceled_at
    )

    for (const fulfillmentId of postFulfillPlan.fulfillmentIdsToShip) {
      const fulfillment = activeFulfillments.find((f) => f.id === fulfillmentId)
      const shipItems = (fulfillment?.items ?? [])
        .filter((fi) => Boolean(fi.line_item_id) && Number(fi.quantity ?? 0) > 0)
        .map((fi) => ({
          id: String(fi.line_item_id),
          quantity: Number(fi.quantity ?? 1),
        }))

      if (shipItems.length > 0) {
        await createOrderShipmentWorkflow(container).run({
          input: {
            order_id: order.id,
            fulfillment_id: fulfillmentId,
            items: shipItems,
            labels: input.tracking_number?.trim()
              ? [{ tracking_number: input.tracking_number.trim(), tracking_url: "", label_url: "" }]
              : [],
            created_by: input.actor_id,
            no_notification: true,
          },
        })
        stepsExecuted.push(`shipment_created:${fulfillmentId}`)
      }
    }

    // 4. Mark fulfillments as delivered.
    for (const fulfillmentId of postFulfillPlan.fulfillmentIdsToDeliver) {
      await markOrderFulfillmentAsDeliveredWorkflow(container).run({
        input: {
          orderId: order.id,
          fulfillmentId,
          no_notification: true,
        },
      })
      stepsExecuted.push(`fulfillment_delivered:${fulfillmentId}`)
    }

    // 5. Complete the order itself.
    if (postFulfillPlan.needsOrderComplete) {
      await completeOrderWorkflow(container).run({
        input: {
          orderIds: [order.id],
        },
      })
      stepsExecuted.push("order_completed")
    }

    const completedAt = new Date().toISOString()

    // 6. Stamp audit metadata ("Entregue e Pago").
    await updateOrderWorkflow(container).run({
      input: {
        id: order.id,
        user_id: input.actor_id,
        metadata: {
          ...(order.metadata ?? {}),
          auto_completed_at: completedAt,
          completed_by: input.actor_id,
          delivery_status_label: "Entregue e Pago",
          payment_status_label: "Pago",
          ...(input.note?.trim() ? { completion_note: input.note.trim() } : {}),
        },
      },
    })

    const finalOrder = (await loadOrder()) ?? order

    // Notify open admin sessions immediately.
    publishStoreEvent({
      storeId: input.store_id,
      type: "order.updated",
      entityId: order.id,
    })

    // Optionally send completion notification to the customer.
    if (input.notify_customer !== false && stepsExecuted.length > 0) {
      try {
        const notificationService = container.resolve(Modules.NOTIFICATION)
        const customerName = [
          finalOrder.shipping_address?.first_name,
          finalOrder.shipping_address?.last_name,
        ]
          .filter(Boolean)
          .join(" ")
          .trim()
        const payloadData = {
          orderId: finalOrder.id,
          displayId: finalOrder.display_id ?? undefined,
          storeName: input.store_name,
          customerName: customerName || "Cliente",
          totalAmount: Number(finalOrder.total ?? 0),
          currencyCode: finalOrder.currency_code || "aoa",
          paymentStatus: "captured",
        }
        const customerPhone = finalOrder.shipping_address?.phone?.trim()
        if (customerPhone) {
          await notificationService.createNotifications({
            to: customerPhone,
            channel: "whatsapp",
            template: "order-completed",
            data: payloadData,
          })
        }
        if (finalOrder.email && !finalOrder.email.endsWith(".myshop.local")) {
          await notificationService.createNotifications({
            to: finalOrder.email,
            channel: "email",
            template: "order-completed",
            data: payloadData,
          })
        }
      } catch (err) {
        logger.warn(
          `Order completion notification notice for ${order.id}: ${err instanceof Error ? err.message : String(err)}`
        )
      }
    }

    return {
      order_id: finalOrder.id,
      display_id: finalOrder.display_id ?? null,
      already_completed: alreadyCompleted,
      steps_executed: stepsExecuted,
      status: String(finalOrder.status ?? "completed"),
      payment_status: String(finalOrder.payment_status ?? "captured"),
      fulfillment_status: String(finalOrder.fulfillment_status ?? "delivered"),
      completed_at: completedAt,
    }
      }
    )

    return new StepResponse<CompleteWhatsAppOrderResult>(result)
  }
)

export const completeWhatsAppOrderWorkflow = createWorkflow(
  "complete-whatsapp-order",
  function (input: CompleteWhatsAppOrderInput) {
    const result = executeCompleteOrderStep(input)
    return new WorkflowResponse(result)
  }
)
