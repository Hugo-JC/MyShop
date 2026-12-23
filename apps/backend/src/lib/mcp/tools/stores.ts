import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import type { McpServer } from "@modelcontextprotocol/server"
import { MCP_MODULE } from "../../../modules/mcp"
import McpModuleService from "../../../modules/mcp/service"
import { MYSHOP_MODULE } from "../../../modules/myshop"
import MyshopModuleService from "../../../modules/myshop/service"
import { createPendingMcpAction } from "../approvals"
import { MCP_ERROR_CODES } from "../constants"
import {
  listAuthorizedStoresForPrincipal,
  switchActiveStoreForGrant,
} from "../store-context"
import { mcpErr, mcpOk, type McpToolEnv, runGuardedTool } from "./helper"

const HOSTNAME_REGEX =
  /^(?=.{1,120}$)[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/

export function registerStoreTools(server: McpServer, env: McpToolEnv) {
  server.registerTool(
    "get_merchant_context",
    {
      title: "Obter Contexto do Lojista",
      description:
        "Devolve o utilizador autenticado, loja ativa atual, lojas autorizadas no MCP e escopos ativos.",
      inputSchema: {},
    },
    async () =>
      runGuardedTool(
        env,
        {
          toolName: "get_merchant_context",
          domain: "stores",
          requiredScope: "mcp:read",
          isWrite: false,
          requiresStore: false,
          args: {},
        },
        async () => {
          const stores = await listAuthorizedStoresForPrincipal(
            env.container,
            env.principal
          )
          const active =
            stores.find((s) => s.id === env.principal.activeStoreId) ||
            (stores.length === 1 ? stores[0] : null)
          return mcpOk({
            owner_user_id: env.principal.ownerUserId,
            client_id: env.principal.clientId,
            grant_type: env.principal.grantType,
            scopes: env.principal.scopes,
            active_store: active
              ? {
                  id: active.id,
                  slug: active.slug,
                  name: active.name,
                  currency_code: active.currency_code,
                  access_mode: active.access_mode,
                }
              : null,
            authorized_stores: stores.map((s) => ({
              id: s.id,
              slug: s.slug,
              name: s.name,
              status: s.status,
              access_mode: s.access_mode,
              currency_code: s.currency_code,
              allowed_domains: s.allowed_domains,
            })),
          })
        }
      )
  )

  server.registerTool(
    "list_authorized_stores",
    {
      title: "Listar Lojas Autorizadas",
      description:
        "Lista apenas as lojas ativas em Definicoes -> Autorizacoes MCP acessiveis por esta ligacao.",
      inputSchema: {},
    },
    async () =>
      runGuardedTool(
        env,
        {
          toolName: "list_authorized_stores",
          domain: "stores",
          requiredScope: "stores:read",
          isWrite: false,
          requiresStore: false,
          args: {},
        },
        async () => {
          const stores = await listAuthorizedStoresForPrincipal(
            env.container,
            env.principal
          )
          return mcpOk({
            count: stores.length,
            active_store_id: env.principal.activeStoreId,
            stores,
          })
        }
      )
  )

  server.registerTool(
    "switch_active_store",
    {
      title: "Trocar Loja Ativa",
      description:
        "Altera a loja ativa persistida nesta ligacao MCP apos verificar autorizacao em tempo real.",
      inputSchema: {
        store_slug: z.string().trim().min(1).max(64),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "switch_active_store",
          domain: "stores",
          requiredScope: "stores:read",
          isWrite: false,
          requiresStore: false,
          storeSlug: args.store_slug,
          args,
        },
        async () => {
          const switched = await switchActiveStoreForGrant(
            env.container,
            env.principal,
            args.store_slug
          )
          if (!switched.ok) {
            return mcpErr(switched.code, switched.message, {
              available_stores: switched.availableStores,
            })
          }
          return mcpOk(
            {
              switched: true,
              active_store: switched.store,
            },
            `Loja ativa alterada para '${switched.store.name}' (${switched.store.slug}).`
          )
        }
      )
  )

  server.registerTool(
    "get_store_overview",
    {
      title: "Resumo Operacional da Loja",
      description:
        "Devolve resumo da loja ativa: produtos, encomendas recentes, estado do tema e pedidos pendentes MCP.",
      inputSchema: {
        store_slug: z.string().trim().min(1).max(64).optional(),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "get_store_overview",
          domain: "stores",
          requiredScope: "stores:read",
          isWrite: false,
          requiresStore: true,
          storeSlug: args.store_slug,
          args,
        },
        async ({ store }) => {
          const query = env.container.resolve(ContainerRegistrationKeys.QUERY)
          const myshopService = env.container.resolve<MyshopModuleService>(MYSHOP_MODULE)
          const mcpService = env.container.resolve<McpModuleService>(MCP_MODULE)

          const [productsRes, ordersRes, installs, pendingActions] = await Promise.all([
            store!.sales_channel_id
              ? query
                  .graph({
                    entity: "product",
                    fields: ["id", "status"],
                    filters: { sales_channels: { id: store!.sales_channel_id } },
                    pagination: { take: 250 },
                  })
                  .catch(() => ({ data: [], metadata: { count: 0 } }))
              : Promise.resolve({ data: [], metadata: { count: 0 } }),
            store!.sales_channel_id
              ? query
                  .graph({
                    entity: "order",
                    fields: ["id", "status", "total", "currency_code", "created_at"],
                    filters: { sales_channel_id: store!.sales_channel_id },
                    pagination: { take: 20, order: { created_at: "DESC" } },
                  })
                  .catch(() => ({ data: [], metadata: { count: 0 } }))
              : Promise.resolve({ data: [], metadata: { count: 0 } }),
            myshopService.listThemeInstallations({ store_id: store!.id }, { take: 1 }),
            mcpService.listMcpPendingActions(
              { store_id: store!.id, status: "pending" },
              { take: 20 }
            ),
          ])

          const products = (productsRes.data || []) as Array<{ status?: string }>
          const orders = (ordersRes.data || []) as Array<{
            id: string
            status?: string
            total?: number
            currency_code?: string
          }>
          const activePending = pendingActions.filter(
            (a) => new Date(a.expires_at) > new Date()
          )
          const install = installs[0] ?? null

          return mcpOk({
            store: {
              id: store!.id,
              slug: store!.slug,
              name: store!.name,
              status: store!.status,
              currency_code: store!.currency_code,
              primary_domain: store!.primary_domain,
              access_mode: store!.access_mode,
            },
            metrics: {
              products_total: productsRes.metadata?.count ?? products.length,
              products_published: products.filter((p) => p.status === "published").length,
              recent_orders_count: ordersRes.metadata?.count ?? orders.length,
              pending_mcp_approvals: activePending.length,
            },
            theme: install
              ? {
                  theme_id: install.theme_id,
                  theme_version: install.theme_version,
                  published_revision: install.published_revision,
                }
              : null,
          })
        }
      )
  )

  server.registerTool(
    "update_store_profile",
    {
      title: "Atualizar Perfil da Loja",
      description:
        "Atualiza nome ou codigo de pais da loja ativa. Dominio e estado exigem aprovacao humana.",
      inputSchema: {
        store_slug: z.string().trim().min(1).max(64).optional(),
        name: z.string().trim().min(2).max(40).optional(),
        default_country_code: z
          .string()
          .trim()
          .regex(/^[a-zA-Z]{2}$/)
          .optional(),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "update_store_profile",
          domain: "stores",
          requiredScope: "stores:write",
          isWrite: true,
          requiresStore: true,
          storeSlug: args.store_slug,
          args,
        },
        async ({ store }) => {
          if (!args.name && !args.default_country_code) {
            throw new MedusaError(
              MedusaError.Types.INVALID_DATA,
              "Informe pelo menos 'name' ou 'default_country_code'."
            )
          }
          const myshopService = env.container.resolve<MyshopModuleService>(MYSHOP_MODULE)
          const updated = await myshopService.updateMyshopStores({
            id: store!.id,
            ...(args.name ? { name: args.name } : {}),
            ...(args.default_country_code
              ? { default_country_code: args.default_country_code.toLowerCase() }
              : {}),
          })
          return mcpOk({
            updated: true,
            store: {
              id: updated.id,
              slug: updated.slug,
              name: updated.name,
              default_country_code: updated.default_country_code,
            },
          })
        }
      )
  )

  server.registerTool(
    "update_store_domain",
    {
      title: "Propor Alteracao de Dominio",
      description:
        "Acao Amarela: cria pedido de aprovacao humana para alterar o dominio principal da loja.",
      inputSchema: {
        store_slug: z.string().trim().min(1).max(64).optional(),
        primary_domain: z.string().trim().min(3).max(120).regex(HOSTNAME_REGEX),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "update_store_domain",
          domain: "stores",
          requiredScope: "stores:write",
          isWrite: true,
          requiresStore: true,
          storeSlug: args.store_slug,
          riskHint: "store_admin",
          args,
        },
        async ({ correlationId, store }) => {
          const pending = await createPendingMcpAction(env.container, {
            principal: env.principal,
            storeId: store!.id,
            storeSlug: store!.slug,
            toolName: "update_store_domain",
            riskCategory: "store_admin",
            impactSummary: `Alterar dominio principal da loja '${store!.name}' de '${store!.primary_domain}' para '${args.primary_domain.toLowerCase()}'.`,
            payload: { primary_domain: args.primary_domain.toLowerCase() },
            correlationId,
          })
          return mcpOk(pending)
        }
      )
  )

  server.registerTool(
    "set_store_status",
    {
      title: "Propor Suspensao/Ativacao de Loja",
      description:
        "Acao Amarela: cria pedido de aprovacao humana para suspender ou reativar uma loja.",
      inputSchema: {
        store_slug: z.string().trim().min(1).max(64).optional(),
        status: z.enum(["active", "suspended"]),
        reason: z.string().trim().min(3).max(300),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "set_store_status",
          domain: "stores",
          requiredScope: "stores:write",
          isWrite: true,
          requiresStore: true,
          storeSlug: args.store_slug,
          riskHint: "store_admin",
          args,
        },
        async ({ correlationId, store }) => {
          const pending = await createPendingMcpAction(env.container, {
            principal: env.principal,
            storeId: store!.id,
            storeSlug: store!.slug,
            toolName: "set_store_status",
            riskCategory: "store_admin",
            impactSummary: `Alterar estado da loja '${store!.name}' para '${args.status}'. Motivo: ${args.reason}`,
            payload: { status: args.status, reason: args.reason },
            correlationId,
          })
          return mcpOk(pending)
        }
      )
  )

  server.registerTool(
    "provision_store",
    {
      title: "Propor Criacao de Nova Loja",
      description:
        "Acao Amarela: propoe criar uma nova loja MyShop (nao fica auto-ativada no MCP sem autorizacao humana).",
      inputSchema: {
        name: z.string().trim().min(2).max(40),
        slug: z.string().trim().min(2).max(48).regex(/^[a-z0-9][a-z0-9-]*[a-z0-9]$/),
        primary_domain: z.string().trim().min(3).max(120).regex(HOSTNAME_REGEX),
        theme_id: z.string().trim().optional(),
        default_country_code: z.string().trim().regex(/^[a-zA-Z]{2}$/).optional(),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "provision_store",
          domain: "stores",
          requiredScope: "stores:write",
          isWrite: true,
          requiresStore: false,
          riskHint: "store_admin",
          args,
        },
        async ({ correlationId }) => {
          const pending = await createPendingMcpAction(env.container, {
            principal: env.principal,
            storeId: null,
            storeSlug: args.slug,
            toolName: "provision_store",
            riskCategory: "store_admin",
            impactSummary: `Provisionar nova loja '${args.name}' (${args.slug}) no dominio '${args.primary_domain}'.`,
            payload: {
              name: args.name,
              slug: args.slug.toLowerCase(),
              primary_domain: args.primary_domain.toLowerCase(),
              theme_id: args.theme_id,
              default_country_code: (args.default_country_code || "ao").toLowerCase(),
            },
            correlationId,
          })
          return mcpOk(pending)
        }
      )
  )

  server.registerTool(
    "get_pending_action_status",
    {
      title: "Estado de Aprovacao Humana",
      description: "Consulta o estado atual de um pedido pendente criado pelo agente.",
      inputSchema: {
        action_id: z.string().trim().min(1),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "get_pending_action_status",
          domain: "stores",
          requiredScope: "mcp:read",
          isWrite: false,
          requiresStore: false,
          args,
        },
        async () => {
          const mcpService = env.container.resolve<McpModuleService>(MCP_MODULE)
          const action = await mcpService
            .retrieveMcpPendingAction(args.action_id)
            .catch(() => null)
          if (!action || action.requested_by_user_id !== env.principal.ownerUserId) {
            return mcpErr(
              MCP_ERROR_CODES.NOT_FOUND,
              "Pedido de aprovacao nao encontrado."
            )
          }
          return mcpOk({
            id: action.id,
            status: action.status,
            tool_name: action.tool_name,
            risk_category: action.risk_category,
            impact_summary: action.impact_summary,
            expires_at: action.expires_at,
            decided_at: action.decided_at,
            execution_result: action.execution_result_json,
          })
        }
      )
  )

  server.registerTool(
    "list_pending_actions",
    {
      title: "Listar Pedidos Pendentes",
      description: "Lista pedidos de confirmacao humana desta ligacao ou loja.",
      inputSchema: {
        store_slug: z.string().trim().optional(),
        status: z
          .enum(["pending", "executed", "rejected", "expired", "failed"])
          .optional(),
        limit: z.number().int().min(1).max(50).default(20),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "list_pending_actions",
          domain: "stores",
          requiredScope: "mcp:read",
          isWrite: false,
          requiresStore: Boolean(args.store_slug),
          storeSlug: args.store_slug,
          args,
        },
        async ({ store }) => {
          const mcpService = env.container.resolve<McpModuleService>(MCP_MODULE)
          const filters: Record<string, unknown> = {
            requested_by_user_id: env.principal.ownerUserId,
          }
          if (store) filters.store_id = store.id
          if (args.status) filters.status = args.status
          const actions = await mcpService.listMcpPendingActions(filters, {
            take: args.limit,
            order: { created_at: "DESC" },
          })
          return mcpOk({
            count: actions.length,
            actions: actions.map((a) => ({
              id: a.id,
              store_id: a.store_id,
              tool_name: a.tool_name,
              risk_category: a.risk_category,
              impact_summary: a.impact_summary,
              status: a.status,
              expires_at: a.expires_at,
            })),
          })
        }
      )
  )
}
