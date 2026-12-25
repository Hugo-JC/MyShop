import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import {
  createCollectionsWorkflow,
  createProductCategoriesWorkflow,
  createProductsWorkflow,
  createProductVariantsWorkflow,
  updateCollectionsWorkflow,
  updateProductCategoriesWorkflow,
  updateProductsWorkflow,
  updateProductVariantsWorkflow,
} from "@medusajs/medusa/core-flows"
import type { McpServer } from "@modelcontextprotocol/server"
import { createPendingMcpAction } from "../approvals"
import { MCP_ERROR_CODES } from "../constants"
import {
  escapeLikePattern,
  hasReservedMetadataKey,
  mcpErr,
  mcpOk,
  type McpToolEnv,
  runGuardedTool,
} from "./helper"

function isSafeImageUrl(url: string): boolean {
  if (url.startsWith("/") && !url.startsWith("//")) {
    return !/[<>]|javascript:|data:|vbscript:/i.test(url)
  }
  try {
    const parsed = new URL(url)
    return parsed.protocol === "https:" || parsed.protocol === "http:"
  } catch {
    return false
  }
}

async function assertProductBelongsToStore(
  env: McpToolEnv,
  productId: string,
  salesChannelId: string | null
) {
  if (!salesChannelId) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Loja sem canal de vendas configurado."
    )
  }
  const query = env.container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "product",
    fields: ["id", "title", "handle", "sales_channels.id"],
    filters: { id: productId },
  })
  const product = data?.[0] as
    | { id: string; title?: string; handle?: string; sales_channels?: Array<{ id?: string }> }
    | undefined
  if (!product) {
    return { ok: false as const, code: MCP_ERROR_CODES.NOT_FOUND, message: "Produto nao encontrado." }
  }
  const channels = product.sales_channels ?? []
  const belongs =
    channels.length === 1 && channels[0]?.id === salesChannelId
  if (!belongs) {
    return {
      ok: false as const,
      code: MCP_ERROR_CODES.CROSS_TENANT_FORBIDDEN,
      message: "Este produto pertence a outra loja.",
    }
  }
  return { ok: true as const, product }
}

export function registerCatalogTools(server: McpServer, env: McpToolEnv) {
  server.registerTool(
    "list_products",
    {
      title: "Listar Produtos da Loja",
      description: "Lista produtos filtrados obrigatoriamente pelo canal de vendas da loja ativa.",
      inputSchema: {
        store_slug: z.string().trim().optional(),
        q: z.string().trim().max(120).optional(),
        status: z.enum(["draft", "proposed", "published", "rejected"]).optional(),
        limit: z.number().int().min(1).max(100).default(24),
        offset: z.number().int().min(0).default(0),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "list_products",
          domain: "catalog",
          requiredScope: "catalog:read",
          isWrite: false,
          requiresStore: true,
          storeSlug: args.store_slug,
          args,
        },
        async ({ store }) => {
          if (!store!.sales_channel_id) {
            return mcpErr(
              MCP_ERROR_CODES.NOT_FOUND,
              "Loja sem canal de vendas configurado."
            )
          }
          const filters: Record<string, unknown> = {
            sales_channels: { id: store!.sales_channel_id },
          }
          if (args.status) filters.status = args.status
          if (args.q) filters.title = { $ilike: `%${escapeLikePattern(args.q)}%` }

          const query = env.container.resolve(ContainerRegistrationKeys.QUERY)
          const { data, metadata } = await query.graph({
            entity: "product",
            fields: [
              "id",
              "title",
              "handle",
              "status",
              "thumbnail",
              "created_at",
              "sales_channels.id",
              "variants.id",
              "variants.title",
              "variants.sku",
              "variants.prices.currency_code",
              "variants.prices.amount",
            ],
            filters,
            pagination: {
              skip: args.offset,
              take: args.limit,
              order: { created_at: "DESC" },
            },
          })
          const products = (data ?? []).filter((product) => {
            const channels = (
              product as { sales_channels?: Array<{ id?: string | null }> }
            ).sales_channels ?? []
            return (
              channels.length === 1 &&
              channels[0]?.id === store!.sales_channel_id
            )
          })
          return mcpOk({
            store_slug: store!.slug,
            count: metadata?.count ?? products.length,
            products,
          })
        }
      )
  )

  server.registerTool(
    "get_product",
    {
      title: "Consultar Produto",
      description: "Le detalhes de um produto verificando se pertence a loja ativa.",
      inputSchema: {
        store_slug: z.string().trim().optional(),
        product_id: z.string().trim().optional(),
        handle: z.string().trim().optional(),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "get_product",
          domain: "catalog",
          requiredScope: "catalog:read",
          isWrite: false,
          requiresStore: true,
          storeSlug: args.store_slug,
          args,
        },
        async ({ store }) => {
          if (!args.product_id && !args.handle) {
            return mcpErr(
              MCP_ERROR_CODES.VALIDATION_ERROR,
              "Informe product_id ou handle."
            )
          }
          const query = env.container.resolve(ContainerRegistrationKeys.QUERY)
          const { data } = await query.graph({
            entity: "product",
            fields: [
              "id",
              "title",
              "subtitle",
              "description",
              "handle",
              "status",
              "thumbnail",
              "images.url",
              "options.id",
              "options.title",
              "options.values.value",
              "variants.id",
              "variants.title",
              "variants.sku",
              "variants.prices.currency_code",
              "variants.prices.amount",
              "sales_channels.id",
            ],
            filters: args.product_id
              ? { id: args.product_id }
              : { handle: args.handle },
          })
          const product = data?.[0] as
            | { sales_channels?: Array<{ id?: string }> }
            | undefined
          if (!product) {
            return mcpErr(MCP_ERROR_CODES.NOT_FOUND, "Produto nao encontrado.")
          }
          const channels = product.sales_channels ?? []
          const belongs =
            channels.length === 1 &&
            channels[0]?.id === store!.sales_channel_id
          if (!belongs) {
            return mcpErr(
              MCP_ERROR_CODES.CROSS_TENANT_FORBIDDEN,
              "Este produto pertence a outra loja."
            )
          }
          return mcpOk({ product })
        }
      )
  )

  server.registerTool(
    "create_product",
    {
      title: "Criar Produto na Loja",
      description:
        "Cria um produto vinculado automaticamente ao canal de vendas da loja ativa.",
      inputSchema: {
        store_slug: z.string().trim().optional(),
        title: z.string().trim().min(2).max(160),
        description: z.string().trim().max(4000).optional(),
        handle: z.string().trim().max(160).optional(),
        status: z.enum(["draft", "published"]).default("draft"),
        price_amount: z.number().nonnegative().optional(),
        currency_code: z.string().trim().min(3).max(3).optional(),
        sku: z.string().trim().max(80).optional(),
        images: z.array(z.string().trim().max(500)).max(8).optional(),
        collection_id: z.string().trim().optional(),
        category_ids: z.array(z.string().trim()).max(10).optional(),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "create_product",
          domain: "catalog",
          requiredScope: "catalog:write",
          isWrite: true,
          requiresStore: true,
          storeSlug: args.store_slug,
          args,
        },
        async ({ store }) => {
          if (!store!.sales_channel_id) {
            return mcpErr(
              MCP_ERROR_CODES.NOT_FOUND,
              "Loja sem canal de vendas configurado."
            )
          }
          const safeImages = (args.images ?? []).filter(isSafeImageUrl)
          if (args.images && safeImages.length !== args.images.length) {
            return mcpErr(
              MCP_ERROR_CODES.VALIDATION_ERROR,
              "Uma ou mais URLs de imagem sao invalidas."
            )
          }
          const currency = (args.currency_code || store!.currency_code || "aoa").toLowerCase()
          const { result } = await createProductsWorkflow(env.container).run({
            input: {
              products: [
                {
                  title: args.title,
                  description: args.description,
                  handle: args.handle,
                  status: args.status,
                  thumbnail: safeImages[0],
                  images: safeImages.map((url) => ({ url })),
                  sales_channels: [{ id: store!.sales_channel_id }],
                  metadata: {
                    myshop_store_id: store!.id,
                    myshop_store_slug: store!.slug,
                  },
                  collection_id: args.collection_id,
                  category_ids: args.category_ids,
                  options: [{ title: "Opcao", values: ["Padrao"] }],
                  variants: [
                    {
                      title: "Padrao",
                      sku: args.sku,
                      options: { Opcao: "Padrao" },
                      manage_inventory: true,
                      prices:
                        typeof args.price_amount === "number"
                          ? [
                              {
                                amount: args.price_amount,
                                currency_code: currency,
                              },
                            ]
                          : [],
                    },
                  ],
                },
              ],
            },
          })
          return mcpOk({
            created: true,
            store_slug: store!.slug,
            product: result[0],
          })
        }
      )
  )

  server.registerTool(
    "update_product",
    {
      title: "Editar Produto",
      description: "Atualiza titulo, descricao, estado ou imagens de um produto da loja ativa.",
      inputSchema: {
        store_slug: z.string().trim().optional(),
        product_id: z.string().trim().min(1),
        title: z.string().trim().min(2).max(160).optional(),
        description: z.string().trim().max(4000).optional(),
        handle: z.string().trim().max(160).optional(),
        status: z.enum(["draft", "published"]).optional(),
        images: z.array(z.string().trim().max(500)).max(8).optional(),
        metadata: z.record(z.string(), z.unknown()).optional(),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "update_product",
          domain: "catalog",
          requiredScope: "catalog:write",
          isWrite: true,
          requiresStore: true,
          storeSlug: args.store_slug,
          args,
        },
        async ({ store }) => {
          if (hasReservedMetadataKey(args.metadata)) {
            return mcpErr(
              MCP_ERROR_CODES.POLICY_BLOCKED,
              "Chaves reservadas (myshop_* / mystore_*) nao podem ser alteradas."
            )
          }
          const check = await assertProductBelongsToStore(
            env,
            args.product_id,
            store!.sales_channel_id
          )
          if (!check.ok) {
            return mcpErr(check.code, check.message)
          }
          const safeImages = args.images?.filter(isSafeImageUrl)
          if (args.images && safeImages && safeImages.length !== args.images.length) {
            return mcpErr(
              MCP_ERROR_CODES.VALIDATION_ERROR,
              "URL de imagem invalida."
            )
          }
          const { result } = await updateProductsWorkflow(env.container).run({
            input: {
              products: [
                {
                  id: args.product_id,
                  ...(args.title ? { title: args.title } : {}),
                  ...(args.description !== undefined
                    ? { description: args.description }
                    : {}),
                  ...(args.handle ? { handle: args.handle } : {}),
                  ...(args.status ? { status: args.status } : {}),
                  ...(safeImages
                    ? {
                        images: safeImages.map((url) => ({ url })),
                        thumbnail: safeImages[0],
                      }
                    : {}),
                  ...(args.metadata ? { metadata: args.metadata } : {}),
                },
              ],
            },
          })
          return mcpOk({ updated: true, product: result[0] })
        }
      )
  )

  server.registerTool(
    "delete_product",
    {
      title: "Propor Exclusao de Produto",
      description:
        "Acao Amarela: cria pedido de aprovacao humana para apagar um produto da loja ativa.",
      inputSchema: {
        store_slug: z.string().trim().optional(),
        product_id: z.string().trim().min(1),
        reason: z.string().trim().max(240).optional(),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "delete_product",
          domain: "catalog",
          requiredScope: "catalog:write",
          isWrite: true,
          requiresStore: true,
          storeSlug: args.store_slug,
          riskHint: "delete",
          args,
        },
        async ({ correlationId, store }) => {
          const check = await assertProductBelongsToStore(
            env,
            args.product_id,
            store!.sales_channel_id
          )
          if (!check.ok) {
            return mcpErr(check.code, check.message)
          }
          const pending = await createPendingMcpAction(env.container, {
            principal: env.principal,
            storeId: store!.id,
            storeSlug: store!.slug,
            toolName: "delete_product",
            riskCategory: "delete",
            impactSummary: `Apagar produto '${check.product.title || args.product_id}' na loja '${store!.name}'.${args.reason ? ` Motivo: ${args.reason}` : ""}`,
            payload: { product_id: args.product_id, reason: args.reason },
            correlationId,
          })
          return mcpOk(pending)
        }
      )
  )

  server.registerTool(
    "manage_product_variants",
    {
      title: "Gerir Variantes de Produto",
      description:
        "Cria ou edita variantes diretamente; apagar variante exige aprovacao humana (Acao Amarela).",
      inputSchema: {
        store_slug: z.string().trim().optional(),
        product_id: z.string().trim().min(1),
        operation: z.enum(["create", "update", "delete"]),
        variant_id: z.string().trim().optional(),
        title: z.string().trim().max(120).optional(),
        sku: z.string().trim().max(80).optional(),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "manage_product_variants",
          domain: "catalog",
          requiredScope: "catalog:write",
          isWrite: true,
          requiresStore: true,
          storeSlug: args.store_slug,
          args,
        },
        async ({ correlationId, store }) => {
          const check = await assertProductBelongsToStore(
            env,
            args.product_id,
            store!.sales_channel_id
          )
          if (!check.ok) return mcpErr(check.code, check.message)

          if (args.operation === "delete") {
            if (!args.variant_id) {
              return mcpErr(
                MCP_ERROR_CODES.VALIDATION_ERROR,
                "variant_id obrigatorio para apagar variante."
              )
            }
            const pending = await createPendingMcpAction(env.container, {
              principal: env.principal,
              storeId: store!.id,
              storeSlug: store!.slug,
              toolName: "manage_product_variants",
              riskCategory: "delete",
              impactSummary: `Apagar variante '${args.variant_id}' do produto '${check.product.title || args.product_id}'.`,
              payload: { variant_id: args.variant_id, product_id: args.product_id },
              correlationId,
            })
            return mcpOk(pending)
          }

          if (args.operation === "create") {
            const { result } = await createProductVariantsWorkflow(
              env.container
            ).run({
              input: {
                product_variants: [
                  {
                    product_id: args.product_id,
                    title: args.title || "Nova Variante",
                    sku: args.sku,
                  },
                ],
              },
            })
            return mcpOk({ created: true, variant: result[0] })
          }

          if (!args.variant_id) {
            return mcpErr(
              MCP_ERROR_CODES.VALIDATION_ERROR,
              "variant_id obrigatorio para editar variante."
            )
          }
          const { result } = await updateProductVariantsWorkflow(
            env.container
          ).run({
            input: {
              product_variants: [
                {
                  id: args.variant_id,
                  ...(args.title ? { title: args.title } : {}),
                  ...(args.sku ? { sku: args.sku } : {}),
                },
              ],
            },
          })
          return mcpOk({ updated: true, variant: result[0] })
        }
      )
  )

  server.registerTool(
    "list_collections",
    {
      title: "Listar Colecoes",
      description: "Lista colecoes de produtos.",
      inputSchema: {
        store_slug: z.string().trim().optional(),
        q: z.string().trim().max(120).optional(),
        limit: z.number().int().min(1).max(100).default(24),
        offset: z.number().int().min(0).default(0),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "list_collections",
          domain: "catalog",
          requiredScope: "catalog:read",
          isWrite: false,
          requiresStore: true,
          storeSlug: args.store_slug,
          args,
        },
        async () => {
          const query = env.container.resolve(ContainerRegistrationKeys.QUERY)
          const filters: Record<string, unknown> = {}
          if (args.q) filters.title = { $ilike: `%${escapeLikePattern(args.q)}%` }
          const { data, metadata } = await query.graph({
            entity: "product_collection",
            fields: ["id", "title", "handle", "created_at"],
            filters,
            pagination: { skip: args.offset, take: args.limit },
          })
          return mcpOk({ count: metadata?.count ?? data?.length ?? 0, collections: data ?? [] })
        }
      )
  )

  server.registerTool(
    "create_collection",
    {
      title: "Criar Colecao",
      description: "Cria uma colecao no catalogo.",
      inputSchema: {
        store_slug: z.string().trim().optional(),
        title: z.string().trim().min(2).max(120),
        handle: z.string().trim().max(120).optional(),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "create_collection",
          domain: "catalog",
          requiredScope: "catalog:write",
          isWrite: true,
          requiresStore: true,
          storeSlug: args.store_slug,
          args,
        },
        async ({ store }) => {
          const { result } = await createCollectionsWorkflow(env.container).run({
            input: {
              collections: [
                {
                  title: args.title,
                  handle: args.handle,
                  metadata: { myshop_store_id: store!.id },
                },
              ],
            },
          })
          return mcpOk({ created: true, collection: result[0] })
        }
      )
  )

  server.registerTool(
    "update_collection",
    {
      title: "Editar Colecao",
      description: "Atualiza titulo ou handle de uma colecao.",
      inputSchema: {
        store_slug: z.string().trim().optional(),
        collection_id: z.string().trim().min(1),
        title: z.string().trim().min(2).max(120).optional(),
        handle: z.string().trim().max(120).optional(),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "update_collection",
          domain: "catalog",
          requiredScope: "catalog:write",
          isWrite: true,
          requiresStore: true,
          storeSlug: args.store_slug,
          args,
        },
        async () => {
          const { result } = await updateCollectionsWorkflow(env.container).run({
            input: {
              selector: { id: args.collection_id },
              update: {
                ...(args.title ? { title: args.title } : {}),
                ...(args.handle ? { handle: args.handle } : {}),
              },
            },
          })
          return mcpOk({ updated: true, collection: result[0] })
        }
      )
  )

  server.registerTool(
    "delete_collection",
    {
      title: "Propor Exclusao de Colecao",
      description: "Acao Amarela: cria pedido de aprovacao humana para apagar uma colecao.",
      inputSchema: {
        store_slug: z.string().trim().optional(),
        collection_id: z.string().trim().min(1),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "delete_collection",
          domain: "catalog",
          requiredScope: "catalog:write",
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
            toolName: "delete_collection",
            riskCategory: "delete",
            impactSummary: `Apagar colecao '${args.collection_id}' na loja '${store!.name}'.`,
            payload: { collection_id: args.collection_id },
            correlationId,
          })
          return mcpOk(pending)
        }
      )
  )

  server.registerTool(
    "list_categories",
    {
      title: "Listar Categorias",
      description: "Lista categorias de produtos.",
      inputSchema: {
        store_slug: z.string().trim().optional(),
        limit: z.number().int().min(1).max(100).default(50),
        offset: z.number().int().min(0).default(0),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "list_categories",
          domain: "catalog",
          requiredScope: "catalog:read",
          isWrite: false,
          requiresStore: true,
          storeSlug: args.store_slug,
          args,
        },
        async () => {
          const query = env.container.resolve(ContainerRegistrationKeys.QUERY)
          const { data, metadata } = await query.graph({
            entity: "product_category",
            fields: ["id", "name", "handle", "is_active"],
            pagination: { skip: args.offset, take: args.limit },
          })
          return mcpOk({ count: metadata?.count ?? data?.length ?? 0, categories: data ?? [] })
        }
      )
  )

  server.registerTool(
    "create_category",
    {
      title: "Criar Categoria",
      description: "Cria uma nova categoria de produtos.",
      inputSchema: {
        store_slug: z.string().trim().optional(),
        name: z.string().trim().min(2).max(120),
        handle: z.string().trim().max(120).optional(),
        is_active: z.boolean().default(true),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "create_category",
          domain: "catalog",
          requiredScope: "catalog:write",
          isWrite: true,
          requiresStore: true,
          storeSlug: args.store_slug,
          args,
        },
        async () => {
          const { result } = await createProductCategoriesWorkflow(
            env.container
          ).run({
            input: {
              product_categories: [
                {
                  name: args.name,
                  handle: args.handle,
                  is_active: args.is_active,
                },
              ],
            },
          })
          return mcpOk({ created: true, category: result[0] })
        }
      )
  )

  server.registerTool(
    "update_category",
    {
      title: "Editar Categoria",
      description: "Atualiza nome, handle ou estado ativo de uma categoria.",
      inputSchema: {
        store_slug: z.string().trim().optional(),
        category_id: z.string().trim().min(1),
        name: z.string().trim().min(2).max(120).optional(),
        handle: z.string().trim().max(120).optional(),
        is_active: z.boolean().optional(),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "update_category",
          domain: "catalog",
          requiredScope: "catalog:write",
          isWrite: true,
          requiresStore: true,
          storeSlug: args.store_slug,
          args,
        },
        async () => {
          const { result } = await updateProductCategoriesWorkflow(
            env.container
          ).run({
            input: {
              selector: { id: args.category_id },
              update: {
                ...(args.name ? { name: args.name } : {}),
                ...(args.handle ? { handle: args.handle } : {}),
                ...(typeof args.is_active === "boolean"
                  ? { is_active: args.is_active }
                  : {}),
              },
            },
          })
          return mcpOk({ updated: true, category: result[0] })
        }
      )
  )

  server.registerTool(
    "delete_category",
    {
      title: "Propor Exclusao de Categoria",
      description: "Acao Amarela: cria pedido de aprovacao humana para apagar uma categoria.",
      inputSchema: {
        store_slug: z.string().trim().optional(),
        category_id: z.string().trim().min(1),
      },
    },
    async (args) =>
      runGuardedTool(
        env,
        {
          toolName: "delete_category",
          domain: "catalog",
          requiredScope: "catalog:write",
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
            toolName: "delete_category",
            riskCategory: "delete",
            impactSummary: `Apagar categoria '${args.category_id}' na loja '${store!.name}'.`,
            payload: { category_id: args.category_id },
            correlationId,
          })
          return mcpOk(pending)
        }
      )
  )
}
