import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import type { McpServer } from "@modelcontextprotocol/server"
import type { OrderNotificationData } from "../../notifications"
import { MCP_ERROR_CODES } from "../constants"
import { checkMcpNotificationRateLimit } from "../policy-engine"
import { mcpErr, mcpOk, type McpToolEnv, runGuardedTool } from "./helper"

export function registerNotificationTools(server: McpServer, env: McpToolEnv) {
  server.registerTool(
    "send_order_notification",
    {
      title: "Enviar Notificacao de Encomenda",
      description:
        "Envia notificacao WhatsApp ou Email usando o nome real da loja ativa (limite: 10/hora por loja).",
      inputSchema: {
        store_slug: z.string().trim().optional(),
        order_id: z.string().trim().min(1),
        channel: z.enum(["whatsapp", "email"]),
        template: z.enum([
          "order-confirmation",
          "payment-reference",
          "shipment-created",
        ]),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "send_order_notification",
          domain: "notifications",
          requiredScope: "notifications:send",
          isWrite: true,
          requiresStore: true,
          storeSlug: args.store_slug,
          args,
        },
        async ({ store }) => {
          const rl = await checkMcpNotificationRateLimit(store!.id)
          if (!rl.ok) {
            return mcpErr(
              MCP_ERROR_CODES.RATE_LIMITED,
              `Limite horario de notificacoes (10/h) atingido para '${store!.name}'. Tente em ${rl.retryAfterSeconds}s.`,
              { retry_after_seconds: rl.retryAfterSeconds }
            )
          }

          const query = env.container.resolve(ContainerRegistrationKeys.QUERY)
          const { data: orders } = await query.graph({
            entity: "order",
            fields: [
              "id",
              "display_id",
              "email",
              "total",
              "currency_code",
              "sales_channel_id",
              "shipping_address.first_name",
              "shipping_address.last_name",
              "shipping_address.phone",
              "payment_collections.payment_sessions.provider_id",
              "payment_collections.payment_sessions.data",
            ],
            filters: { id: args.order_id },
          })
          const order = orders?.[0] as unknown as
            | {
                id: string
                display_id?: number | string | null
                email?: string | null
                total?: number
                currency_code?: string
                sales_channel_id?: string | null
                shipping_address?: {
                  first_name?: string | null
                  last_name?: string | null
                  phone?: string | null
                } | null
                payment_collections?: Array<{
                  payment_sessions?: Array<{
                    provider_id?: string
                    data?: Record<string, unknown>
                  }>
                }>
              }
            | undefined
          if (!order) {
            return mcpErr(MCP_ERROR_CODES.NOT_FOUND, "Encomenda nao encontrada.")
          }
          if (!store!.sales_channel_id || order.sales_channel_id !== store!.sales_channel_id) {
            return mcpErr(
              MCP_ERROR_CODES.CROSS_TENANT_FORBIDDEN,
              "Esta encomenda pertence a outra loja."
            )
          }

          const recipient =
            args.channel === "whatsapp"
              ? order.shipping_address?.phone?.trim()
              : order.email?.trim()
          if (!recipient) {
            return mcpErr(
              MCP_ERROR_CODES.VALIDATION_ERROR,
              args.channel === "whatsapp"
                ? "A encomenda nao tem telefone/WhatsApp."
                : "A encomenda nao tem email."
            )
          }

          const session = order.payment_collections?.[0]?.payment_sessions?.[0]
          const reference = session?.data?.reference as
            | { entity?: string; referenceNumber?: string }
            | undefined
          const payloadData: OrderNotificationData = {
            orderId: order.id,
            displayId: order.display_id ?? undefined,
            storeName: store!.name,
            customerName:
              [order.shipping_address?.first_name, order.shipping_address?.last_name]
                .filter(Boolean)
                .join(" ")
                .trim() || "Cliente",
            totalAmount: Number(order.total ?? 0),
            currencyCode: order.currency_code || store!.currency_code,
            paymentMethod: session?.provider_id,
            referenceEntity: reference?.entity,
            referenceNumber: reference?.referenceNumber,
          }

          const notificationService = env.container.resolve(Modules.NOTIFICATION)
          await notificationService.createNotifications({
            to: recipient,
            channel: args.channel,
            template: args.template,
            data: payloadData,
          })

          return mcpOk({
            sent: true,
            store_name: store!.name,
            channel: args.channel,
            template: args.template,
          })
        }
      )
  )
}
