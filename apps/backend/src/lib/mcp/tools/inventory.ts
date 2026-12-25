import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import {
  updateInventoryLevelsWorkflow,
  upsertVariantPricesWorkflow,
} from "@medusajs/medusa/core-flows"
import type { McpServer } from "@modelcontextprotocol/server"
import { createPendingMcpAction } from "../approvals"
import { MCP_ERROR_CODES } from "../constants"
import { evaluateMcpPolicy } from "../policy-engine"
import { mcpErr, mcpOk, type McpToolEnv, runGuardedTool } from "./helper"

type StoreProductInventory = {
  sales_channels?: Array<{ id?: string | null }> | null
  variants?: Array<{
    inventory_items?: Array<{ inventory_item_id?: string | null }> | null
  }> | null
}

async function getStoreInventoryItemIds(
  container: McpToolEnv["container"],
  salesChannelId: string
): Promise<string[]> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "product",
    fields: [
      "sales_channels.id",
      "variants.inventory_items.inventory_item_id",
    ],
    filters: { sales_channels: { id: salesChannelId } },
    pagination: { take: 10_000 },
  })

  return Array.from(
    new Set(
      ((data ?? []) as StoreProductInventory[])
        .filter((product) => {
          const channels = product.sales_channels ?? []
          return (
            channels.length === 1 && channels[0]?.id === salesChannelId
          )
        })
        .flatMap((product) => product.variants ?? [])
        .flatMap((variant) => variant.inventory_items ?? [])
        .map((item) => item.inventory_item_id)
        .filter((id): id is string => Boolean(id))
    )
  )
}

export function registerInventoryTools(server: McpServer, env: McpToolEnv) {
  server.registerTool(
    "get_inventory_levels",
    {
      title: "Consultar Stock da Loja",
      description: "Lista niveis de stock de variantes pertencentes a loja ativa.",
      inputSchema: {
        store_slug: z.string().trim().optional(),
        sku: z.string().trim().optional(),
        limit: z.number().int().min(1).max(100).default(30),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "get_inventory_levels",
          domain: "inventory",
          requiredScope: "catalog:read",
          isWrite: false,
          requiresStore: true,
          storeSlug: args.store_slug,
          args,
        },
        async ({ store }) => {
          const query = env.container.resolve(ContainerRegistrationKeys.QUERY)
          if (!store!.sales_channel_id) {
            return mcpOk({ store_slug: store!.slug, inventory_items: [] })
          }
          const inventoryItemIds = await getStoreInventoryItemIds(
            env.container,
            store!.sales_channel_id
          )
          if (inventoryItemIds.length === 0) {
            return mcpOk({ store_slug: store!.slug, inventory_items: [] })
          }
          const { data } = await query.graph({
            entity: "inventory_item",
            fields: [
              "id",
              "sku",
              "title",
              "location_levels.id",
              "location_levels.location_id",
              "location_levels.stocked_quantity",
              "location_levels.reserved_quantity",
            ],
            filters: {
              id: inventoryItemIds,
              ...(args.sku ? { sku: args.sku } : {}),
            },
            pagination: { take: args.limit },
          })
          return mcpOk({
            store_slug: store!.slug,
            inventory_items: data ?? [],
          })
        }
      )
  )

  server.registerTool(
    "adjust_inventory",
    {
      title: "Ajustar Stock",
      description: "Atualiza a quantidade em stock de um item de inventario.",
      inputSchema: {
        store_slug: z.string().trim().optional(),
        inventory_item_id: z.string().trim().min(1),
        location_id: z.string().trim().min(1),
        stocked_quantity: z.number().int().min(0),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "adjust_inventory",
          domain: "inventory",
          requiredScope: "inventory:write",
          isWrite: true,
          requiresStore: true,
          storeSlug: args.store_slug,
          args,
        },
        async ({ store }) => {
          if (!store!.sales_channel_id) {
            return mcpErr(MCP_ERROR_CODES.NOT_FOUND, "Loja sem canal de vendas configurado.")
          }
          const inventoryItemIds = await getStoreInventoryItemIds(
            env.container,
            store!.sales_channel_id
          )
          if (!inventoryItemIds.includes(args.inventory_item_id)) {
            return mcpErr(
              MCP_ERROR_CODES.CROSS_TENANT_FORBIDDEN,
              "Este item de inventario nao pertence a loja ativa."
            )
          }
          await updateInventoryLevelsWorkflow(env.container).run({
            input: {
              updates: [
                {
                  inventory_item_id: args.inventory_item_id,
                  location_id: args.location_id,
                  stocked_quantity: args.stocked_quantity,
                },
              ],
            },
          })
          return mcpOk({
            updated: true,
            store_slug: store!.slug,
            inventory_item_id: args.inventory_item_id,
            location_id: args.location_id,
            stocked_quantity: args.stocked_quantity,
          })
        }
      )
  )

  server.registerTool(
    "update_variant_prices",
    {
      title: "Atualizar Precos da Variante",
      description:
        "Atualiza precos de uma variante na loja ativa. Quedas superiores a 50% exigem aprovacao humana.",
      inputSchema: {
        store_slug: z.string().trim().optional(),
        variant_id: z.string().trim().min(1),
        prices: z
          .array(
            z.object({
              currency_code: z.string().trim().min(3).max(3),
              amount: z.number().nonnegative(),
            })
          )
          .min(1)
          .max(10),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "update_variant_prices",
          domain: "inventory",
          requiredScope: "catalog:write",
          isWrite: true,
          requiresStore: true,
          storeSlug: args.store_slug,
          args,
        },
        async ({ correlationId, store }) => {
          const query = env.container.resolve(ContainerRegistrationKeys.QUERY)
          const { data } = await query.graph({
            entity: "product_variant",
            fields: [
              "id",
              "product_id",
              "title",
              "product.sales_channels.id",
              "prices.currency_code",
              "prices.amount",
            ],
            filters: { id: args.variant_id },
          })
          const variant = data?.[0] as
            | {
                id: string
                product_id?: string | null
                title?: string
                product?: { sales_channels?: Array<{ id?: string }> }
                prices?: Array<{ currency_code?: string; amount?: number }>
              }
            | undefined
          if (!variant || !variant.product_id) {
            return mcpErr(MCP_ERROR_CODES.NOT_FOUND, "Variante nao encontrada.")
          }
          const belongs = (variant.product?.sales_channels ?? []).some(
            (sc) => sc?.id === store!.sales_channel_id
          )
          if (!belongs) {
            return mcpErr(
              MCP_ERROR_CODES.CROSS_TENANT_FORBIDDEN,
              "Esta variante pertence a outra loja."
            )
          }

          let maxDropPercent = 0
          for (const nextPrice of args.prices) {
            const existing = (variant.prices ?? []).find(
              (p) =>
                p.currency_code?.toLowerCase() ===
                nextPrice.currency_code.toLowerCase()
            )
            if (existing && typeof existing.amount === "number" && existing.amount > 0) {
              const drop = ((existing.amount - nextPrice.amount) / existing.amount) * 100
              if (drop > maxDropPercent) {
                maxDropPercent = drop
              }
            }
          }

          const policy = evaluateMcpPolicy({
            toolName: "update_variant_prices",
            principal: env.principal,
            store,
            domain: "inventory",
            requiredScope: "catalog:write",
            isWrite: true,
            priceDropPercent: maxDropPercent,
          })

          const normalizedPrices = args.prices.map((p) => ({
            currency_code: p.currency_code.toLowerCase(),
            amount: p.amount,
          }))

          if (policy.decision === "require_approval") {
            const pending = await createPendingMcpAction(env.container, {
              principal: env.principal,
              storeId: store!.id,
              storeSlug: store!.slug,
              toolName: "update_variant_prices",
              riskCategory: policy.riskCategory,
              impactSummary: `Atualizar preco da variante '${variant.title || args.variant_id}' (reducao de ${maxDropPercent.toFixed(1)}%).`,
              payload: {
                variantPrices: [
                  {
                    variant_id: args.variant_id,
                    product_id: variant.product_id,
                    prices: normalizedPrices,
                  },
                ],
              },
              correlationId,
            })
            return mcpOk(pending)
          }

          await upsertVariantPricesWorkflow(env.container).run({
            input: {
              variantPrices: [
                {
                  variant_id: args.variant_id,
                  product_id: variant.product_id,
                  prices: normalizedPrices,
                },
              ],
              previousVariantIds: [],
            },
          })
          return mcpOk({
            updated: true,
            variant_id: args.variant_id,
            prices: normalizedPrices,
          })
        }
      )
  )
}
