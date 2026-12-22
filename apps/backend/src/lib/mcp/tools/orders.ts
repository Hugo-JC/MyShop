import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import {
  createOrderFulfillmentWorkflow,
  createOrderShipmentWorkflow,
  updateOrderWorkflow,
} from "@medusajs/medusa/core-flows"
import type { McpServer } from "@modelcontextprotocol/server"
import { createPendingMcpAction } from "../approvals"
import { MCP_ERROR_CODES } from "../constants"
import { mcpErr, mcpOk, type McpToolEnv, runGuardedTool } from "./helper"

async function assertOrderBelongsToStore(
  env: McpToolEnv,
  orderId: string,
  salesChannelId: string | null
) {
  const query = env.container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "display_id",
      "status",
      "email",
      "total",
      "currency_code",
      "sales_channel_id",
      "metadata",
      "items.id",
      "items.title",
      "items.quantity",
      "fulfillments.id",
      "shipping_address.first_name",
      "shipping_address.last_name",
      "shipping_address.city",
    ],
    filters: { id: orderId },
  })
  const order = data?.[0] as unknown as
    | {
        id: string
        display_id?: number | string | null
        status?: string
        sales_channel_id?: string | null
        metadata?: Record<string, unknown> | null
        items?: Array<{ id: string; quantity?: number }>
      }
    | undefined
  if (!order) {
    return {
      ok: false as const,
      code: MCP_ERROR_CODES.NOT_FOUND,
      message: "Encomenda nao encontrada.",
    }
  }
  if (!salesChannelId || order.sales_channel_id !== salesChannelId) {
    return {
      ok: false as const,
      code: MCP_ERROR_CODES.CROSS_TENANT_FORBIDDEN,
      message: "Esta encomenda pertence a outra loja.",
    }
  }
  return { ok: true as const, order }
}

export function registerOrderTools(server: McpServer, env: McpToolEnv) {
  server.registerTool(
    "list_orders",
    {
      title: "Listar Encomendas da Loja",
      description: "Lista encomendas filtradas diretamente na BD pelo canal de vendas da loja ativa.",
      inputSchema: {
        store_slug: z.string().trim().optional(),
        status: z.string().trim().optional(),
        limit: z.number().int().min(1).max(100).default(20),
        offset: z.number().int().min(0).default(0),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "list_orders",
          domain: "orders",
          requiredScope: "orders:read",
          isWrite: false,
          requiresStore: true,
          storeSlug: args.store_slug,
          args,
        },
        async ({ store }) => {
          if (!store!.sales_channel_id) {
            return mcpOk({ count: 0, orders: [] })
          }
          const filters: Record<string, unknown> = {
            sales_channel_id: store!.sales_channel_id,
          }
          if (args.status) filters.status = args.status

          const query = env.container.resolve(ContainerRegistrationKeys.QUERY)
          const { data, metadata } = await query.graph({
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
              "shipping_address.first_name",
              "shipping_address.last_name",
            ],
            filters,
            pagination: {
              skip: args.offset,
              take: args.limit,
              order: { created_at: "DESC" },
            },
          })
          return mcpOk({
            store_slug: store!.slug,
            count: metadata?.count ?? data?.length ?? 0,
            orders: data ?? [],
          })
        }
      )
  )

  server.registerTool(
    "get_order",
    {
      title: "Consultar Encomenda",
      description: "Mostra os detalhes de uma encomenda pertencente a loja ativa.",
      inputSchema: {
        store_slug: z.string().trim().optional(),
        order_id: z.string().trim().min(1),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "get_order",
          domain: "orders",
          requiredScope: "orders:read",
          isWrite: false,
          requiresStore: true,
          storeSlug: args.store_slug,
          args,
        },
        async ({ store }) => {
          const check = await assertOrderBelongsToStore(
            env,
            args.order_id,
            store!.sales_channel_id
          )
          if (!check.ok) return mcpErr(check.code, check.message)
          return mcpOk({ order: check.order })
        }
      )
  )

  server.registerTool(
    "add_order_note",
    {
      title: "Adicionar Nota Interna",
      description: "Adiciona uma nota interna a encomenda sem alterar chaves reservadas.",
      inputSchema: {
        store_slug: z.string().trim().optional(),
        order_id: z.string().trim().min(1),
        note: z.string().trim().min(1).max(600),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "add_order_note",
          domain: "orders",
          requiredScope: "orders:write",
          isWrite: true,
          requiresStore: true,
          storeSlug: args.store_slug,
          args,
        },
        async ({ store }) => {
          const check = await assertOrderBelongsToStore(
            env,
            args.order_id,
            store!.sales_channel_id
          )
          if (!check.ok) return mcpErr(check.code, check.message)

          const existingMeta = check.order.metadata || {}
          const existingNotes = Array.isArray(existingMeta.internal_notes)
            ? existingMeta.internal_notes
            : []
          const nextNotes = [
            ...existingNotes.slice(-20),
            {
              text: args.note,
              by: `mcp:${env.principal.ownerUserId}`,
              at: new Date().toISOString(),
            },
          ]

          await updateOrderWorkflow(env.container).run({
            input: {
              id: args.order_id,
              user_id: env.principal.ownerUserId,
              metadata: {
                ...existingMeta,
                internal_notes: nextNotes,
              },
            },
          })
          return mcpOk({ updated: true, order_id: args.order_id })
        }
      )
  )

  server.registerTool(
    "create_order_fulfillment",
    {
      title: "Preparar Encomenda",
      description: "Cria fulfillment para os itens de uma encomenda da loja ativa.",
      inputSchema: {
        store_slug: z.string().trim().optional(),
        order_id: z.string().trim().min(1),
        no_notification: z.boolean().default(false),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "create_order_fulfillment",
          domain: "orders",
          requiredScope: "orders:write",
          isWrite: true,
          requiresStore: true,
          storeSlug: args.store_slug,
          args,
        },
        async ({ store }) => {
          const check = await assertOrderBelongsToStore(
            env,
            args.order_id,
            store!.sales_channel_id
          )
          if (!check.ok) return mcpErr(check.code, check.message)
          const items = (check.order.items ?? []).map((item) => ({
            id: item.id,
            quantity: Number(item.quantity ?? 1),
          }))
          const { result } = await createOrderFulfillmentWorkflow(
            env.container
          ).run({
            input: {
              order_id: args.order_id,
              items,
              no_notification: args.no_notification,
            },
          })
          return mcpOk({ fulfilled: true, fulfillment: result })
        }
      )
  )

  server.registerTool(
    "create_order_shipment",
    {
      title: "Expedir Encomenda",
      description: "Regista a expedicao (shipment) de um fulfillment existente.",
      inputSchema: {
        store_slug: z.string().trim().optional(),
        order_id: z.string().trim().min(1),
        fulfillment_id: z.string().trim().min(1),
        tracking_number: z.string().trim().max(120).optional(),
        tracking_url: z.string().trim().url().max(300).optional(),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "create_order_shipment",
          domain: "orders",
          requiredScope: "orders:write",
          isWrite: true,
          requiresStore: true,
          storeSlug: args.store_slug,
          args,
        },
        async ({ store }) => {
          const check = await assertOrderBelongsToStore(
            env,
            args.order_id,
            store!.sales_channel_id
          )
          if (!check.ok) return mcpErr(check.code, check.message)
          const labels = args.tracking_number
            ? [
                {
                  tracking_number: args.tracking_number,
                  tracking_url: args.tracking_url || "",
                  label_url: "",
                },
              ]
            : []
          const { result } = await createOrderShipmentWorkflow(
            env.container
          ).run({
            input: {
              order_id: args.order_id,
              fulfillment_id: args.fulfillment_id,
              labels,
              items: (check.order.items ?? []).map((item) => ({
                id: item.id,
                quantity: Number(item.quantity ?? 1),
              })),
            },
          })
          return mcpOk({ shipped: true, shipment: result })
        }
      )
  )

  server.registerTool(
    "cancel_order",
    {
      title: "Propor Cancelamento de Encomenda",
      description:
        "Acao Amarela: cria pedido de aprovacao humana para cancelar uma encomenda.",
      inputSchema: {
        store_slug: z.string().trim().optional(),
        order_id: z.string().trim().min(1),
        reason: z.string().trim().min(3).max(300),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "cancel_order",
          domain: "orders",
          requiredScope: "orders:write",
          isWrite: true,
          requiresStore: true,
          storeSlug: args.store_slug,
          riskHint: "finance",
          args,
        },
        async ({ correlationId, store }) => {
          const check = await assertOrderBelongsToStore(
            env,
            args.order_id,
            store!.sales_channel_id
          )
          if (!check.ok) return mcpErr(check.code, check.message)
          const pending = await createPendingMcpAction(env.container, {
            principal: env.principal,
            storeId: store!.id,
            storeSlug: store!.slug,
            toolName: "cancel_order",
            riskCategory: "finance",
            impactSummary: `Cancelar encomenda #${check.order.display_id || args.order_id} na loja '${store!.name}'. Motivo: ${args.reason}`,
            payload: { order_id: args.order_id, reason: args.reason },
            correlationId,
          })
          return mcpOk(pending)
        }
      )
  )

  server.registerTool(
    "capture_order_payment",
    {
      title: "Capturar Pagamento (Nao Suportado em AppyPay Live)",
      description:
        "Verifica suporte do provedor; para AppyPay live devolve NOT_SUPPORTED_BY_PROVIDER.",
      inputSchema: {
        store_slug: z.string().trim().optional(),
        order_id: z.string().trim().min(1),
        payment_id: z.string().trim().min(1),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "capture_order_payment",
          domain: "finance",
          requiredScope: "finance:approve",
          isWrite: true,
          requiresStore: true,
          storeSlug: args.store_slug,
          riskHint: "finance",
          args,
        },
        async ({ store }) => {
          const check = await assertOrderBelongsToStore(
            env,
            args.order_id,
            store!.sales_channel_id
          )
          if (!check.ok) return mcpErr(check.code, check.message)
          return mcpErr(
            MCP_ERROR_CODES.NOT_SUPPORTED_BY_PROVIDER,
            "Captura automatica AppyPay ainda nao esta disponivel via MCP. Confirme manualmente no painel financeiro."
          )
        }
      )
  )

  server.registerTool(
    "refund_order_payment",
    {
      title: "Reembolsar Pagamento (Nao Suportado em AppyPay Live)",
      description:
        "Nunca simula reembolsos. Devolve NOT_SUPPORTED_BY_PROVIDER para AppyPay live.",
      inputSchema: {
        store_slug: z.string().trim().optional(),
        order_id: z.string().trim().min(1),
        payment_id: z.string().trim().min(1),
        amount: z.number().positive(),
        reason: z.string().trim().min(3).max(240),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "refund_order_payment",
          domain: "finance",
          requiredScope: "finance:approve",
          isWrite: true,
          requiresStore: true,
          storeSlug: args.store_slug,
          riskHint: "finance",
          args,
        },
        async ({ store }) => {
          const check = await assertOrderBelongsToStore(
            env,
            args.order_id,
            store!.sales_channel_id
          )
          if (!check.ok) return mcpErr(check.code, check.message)
          return mcpErr(
            MCP_ERROR_CODES.NOT_SUPPORTED_BY_PROVIDER,
            "Reembolso automatico AppyPay nao esta disponivel via MCP. Processe o estorno diretamente no painel AppyPay."
          )
        }
      )
  )

  server.registerTool(
    "list_customers",
    {
      title: "Listar Clientes da Loja",
      description:
        "Lista apenas clientes que possuem encomendas no canal de vendas da loja ativa.",
      inputSchema: {
        store_slug: z.string().trim().optional(),
        limit: z.number().int().min(1).max(50).default(20),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "list_customers",
          domain: "customers",
          requiredScope: "customers:read",
          isWrite: false,
          requiresStore: true,
          storeSlug: args.store_slug,
          args,
        },
        async ({ store }) => {
          if (!store!.sales_channel_id) {
            return mcpOk({ count: 0, customers: [] })
          }
          const query = env.container.resolve(ContainerRegistrationKeys.QUERY)
          const { data: orders } = await query.graph({
            entity: "order",
            fields: [
              "customer_id",
              "email",
              "shipping_address.first_name",
              "shipping_address.last_name",
              "total",
              "currency_code",
            ],
            filters: { sales_channel_id: store!.sales_channel_id },
            pagination: { take: 200, order: { created_at: "DESC" } },
          })

          const byCustomer = new Map<
            string,
            {
              customer_id: string | null
              name: string
              email: string | null
              orders_count: number
              total_spent: number
              currency_code: string
            }
          >()

          for (const row of (orders || []) as Array<{
            customer_id?: string | null
            email?: string | null
            shipping_address?: { first_name?: string | null; last_name?: string | null } | null
            total?: number
            currency_code?: string
          }>) {
            const key = row.customer_id || row.email || "guest"
            const existing = byCustomer.get(key)
            const name =
              [row.shipping_address?.first_name, row.shipping_address?.last_name]
                .filter(Boolean)
                .join(" ")
                .trim() || "Cliente"
            if (existing) {
              existing.orders_count += 1
              existing.total_spent += Number(row.total ?? 0)
            } else {
              byCustomer.set(key, {
                customer_id: row.customer_id ?? null,
                name,
                email: row.email ?? null,
                orders_count: 1,
                total_spent: Number(row.total ?? 0),
                currency_code: row.currency_code || store!.currency_code,
              })
            }
          }

          const list = Array.from(byCustomer.values()).slice(0, args.limit)
          return mcpOk({
            store_slug: store!.slug,
            count: list.length,
            customers: list,
          })
        }
      )
  )
}
