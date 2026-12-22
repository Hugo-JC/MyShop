import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import { createPromotionsWorkflow } from "@medusajs/medusa/core-flows"
import type { McpServer } from "@modelcontextprotocol/server"
import { createPendingMcpAction } from "../approvals"
import { evaluateMcpPolicy } from "../policy-engine"
import { mcpOk, type McpToolEnv, runGuardedTool } from "./helper"

export function registerDiscountTools(server: McpServer, env: McpToolEnv) {
  server.registerTool(
    "list_promotions",
    {
      title: "Listar Promocoes",
      description: "Lista promocoes ativas no catalogo.",
      inputSchema: {
        store_slug: z.string().trim().optional(),
        limit: z.number().int().min(1).max(100).default(20),
        offset: z.number().int().min(0).default(0),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "list_promotions",
          domain: "discounts",
          requiredScope: "catalog:read",
          isWrite: false,
          requiresStore: true,
          storeSlug: args.store_slug,
          args,
        },
        async () => {
          const query = env.container.resolve(ContainerRegistrationKeys.QUERY)
          const { data, metadata } = await query.graph({
            entity: "promotion",
            fields: [
              "id",
              "code",
              "status",
              "type",
              "application_method.type",
              "application_method.value",
              "application_method.currency_code",
            ],
            pagination: { skip: args.offset, take: args.limit },
          })
          return mcpOk({ count: metadata?.count ?? data?.length ?? 0, promotions: data ?? [] })
        }
      )
  )

  server.registerTool(
    "create_promotion",
    {
      title: "Criar Promocao",
      description:
        "Cria promocao dentro do teto automatico da loja (default <= 20%). Acima do teto exige aprovacao humana.",
      inputSchema: {
        store_slug: z.string().trim().optional(),
        code: z.string().trim().min(3).max(40),
        type: z.enum(["percentage", "fixed"]),
        value: z.number().positive(),
        target_type: z.enum(["items", "order"]).default("order"),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "create_promotion",
          domain: "discounts",
          requiredScope: "discounts:write",
          isWrite: true,
          requiresStore: true,
          storeSlug: args.store_slug,
          args,
        },
        async ({ correlationId, store }) => {
          const discountPercent = args.type === "percentage" ? args.value : undefined
          const policy = evaluateMcpPolicy({
            toolName: "create_promotion",
            principal: env.principal,
            store,
            domain: "discounts",
            requiredScope: "discounts:write",
            isWrite: true,
            discountPercent,
            forceApproval: args.type === "fixed",
            riskHint: "discount_high",
          })

          const promotionPayload = {
            code: args.code.toUpperCase(),
            type: "standard",
            status: "active",
            application_method: {
              type: args.type,
              target_type: args.target_type,
              value: args.value,
              currency_code:
                args.type === "fixed" ? store!.currency_code : undefined,
            },
          }

          if (policy.decision === "require_approval") {
            const pending = await createPendingMcpAction(env.container, {
              principal: env.principal,
              storeId: store!.id,
              storeSlug: store!.slug,
              toolName: "create_promotion",
              riskCategory: "discount_high",
              impactSummary: `Criar promocao '${args.code.toUpperCase()}' (${args.value}${args.type === "percentage" ? "%" : ` ${store!.currency_code.toUpperCase()}`}) na loja '${store!.name}'.`,
              payload: { promotion: promotionPayload },
              correlationId,
            })
            return mcpOk(pending)
          }

          type CreatePromoItem = Parameters<
            ReturnType<typeof createPromotionsWorkflow>["run"]
          >[0]["input"]["promotionsData"][number]
          const { result } = await createPromotionsWorkflow(env.container).run({
            input: {
              promotionsData: [promotionPayload as unknown as CreatePromoItem],
            },
          })
          return mcpOk({ created: true, promotion: result[0] })
        }
      )
  )

  server.registerTool(
    "delete_promotion",
    {
      title: "Propor Exclusao de Promocao",
      description: "Acao Amarela: cria pedido de aprovacao humana para apagar uma promocao.",
      inputSchema: {
        store_slug: z.string().trim().optional(),
        promotion_id: z.string().trim().min(1),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "delete_promotion",
          domain: "discounts",
          requiredScope: "discounts:write",
          isWrite: true,
          requiresStore: true,
          storeSlug: args.store_slug,
          riskHint: "delete",
          args,
        },
        async ({ correlationId, store }) => {
          const pending = await createPendingMcpAction(env.container, {
            principal: env.principal,
            storeId: store!.id,
            storeSlug: store!.slug,
            toolName: "delete_promotion",
            riskCategory: "delete",
            impactSummary: `Apagar promocao '${args.promotion_id}' na loja '${store!.name}'.`,
            payload: { promotion_id: args.promotion_id },
            correlationId,
          })
          return mcpOk(pending)
        }
      )
  )
}
