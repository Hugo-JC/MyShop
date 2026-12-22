import type {
  CreatePromotionDTO,
  MedusaContainer,
  UpdatePromotionDTO,
} from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import {
  cancelOrderWorkflow,
  createPromotionsWorkflow,
  deleteCollectionsWorkflow,
  deleteProductCategoriesWorkflow,
  deleteProductsWorkflow,
  deleteProductVariantsWorkflow,
  deletePromotionsWorkflow,
  updatePromotionsWorkflow,
  upsertVariantPricesWorkflow,
} from "@medusajs/medusa/core-flows"
import { MCP_MODULE } from "../../modules/mcp"
import McpModuleService from "../../modules/mcp/service"
import { MYSHOP_MODULE } from "../../modules/myshop"
import MyshopModuleService from "../../modules/myshop/service"
import provisionMyshopStoreWorkflow from "../../workflows/provision-myshop-store"
import publishThemeWorkflow from "../../workflows/publish-theme"
import rollbackThemeWorkflow from "../../workflows/rollback-theme"
import { updateStoreStatusWorkflow } from "../../workflows/update-store-status"
import { recordMcpAudit } from "./audit"
import type { AuthenticatedMcpPrincipal } from "./auth"
import { type McpRiskCategory, readApprovalTtlSeconds } from "./constants"
import { computePayloadHash } from "./crypto"

export async function createPendingMcpAction(
  container: MedusaContainer,
  input: {
    principal: AuthenticatedMcpPrincipal
    storeId: string | null
    storeSlug?: string | null
    toolName: string
    riskCategory: McpRiskCategory
    impactSummary: string
    payload: Record<string, unknown>
    correlationId: string
  }
) {
  const mcpService = container.resolve<McpModuleService>(MCP_MODULE)
  const ttlSeconds = readApprovalTtlSeconds()
  const expiresAt = new Date(Date.now() + ttlSeconds * 1000)
  const payloadHash = computePayloadHash({
    toolName: input.toolName,
    storeId: input.storeId,
    payload: input.payload,
  })

  const created = await mcpService.createMcpPendingActions({
    grant_id: input.principal.grantId,
    store_id: input.storeId,
    requested_by_user_id: input.principal.ownerUserId,
    client_id: input.principal.clientId,
    tool_name: input.toolName,
    risk_category: input.riskCategory,
    impact_summary: input.impactSummary.slice(0, 1000),
    payload_json: input.payload,
    payload_hash: payloadHash,
    status: "pending",
    expires_at: expiresAt,
    decided_by_user_id: null,
    decided_at: null,
    execution_result_json: null,
  })

  await recordMcpAudit(container, {
    correlationId: input.correlationId,
    grantId: input.principal.grantId,
    ownerUserId: input.principal.ownerUserId,
    clientId: input.principal.clientId,
    storeId: input.storeId,
    storeSlug: input.storeSlug ?? null,
    toolName: input.toolName,
    actionKind: "approval_request",
    decision: "pending_approval",
    args: input.payload,
    resultSummary: `Aguardando aprovacao humana (${created.id}).`,
  })

  return {
    status: "pending_human_approval" as const,
    action_id: created.id,
    store_slug: input.storeSlug ?? null,
    risk_category: input.riskCategory,
    impact_summary: input.impactSummary,
    expires_at: expiresAt.toISOString(),
    next_step:
      "Peca ao lojista para abrir o painel Admin em Definicoes -> Autorizacoes MCP -> Aprovacoes Pendentes e clicar em Aprovar e Executar.",
  }
}

async function executeApprovedPayload(
  container: MedusaContainer,
  action: {
    tool_name: string
    store_id: string | null
    payload_json: Record<string, unknown>
  },
  decidedByUserId: string
): Promise<Record<string, unknown>> {
  const payload = action.payload_json || {}
  const storeId = action.store_id

  switch (action.tool_name) {
    case "publish_theme": {
      if (!storeId) {
        throw new MedusaError(MedusaError.Types.INVALID_DATA, "store_id obrigatorio.")
      }
      const { result } = await publishThemeWorkflow(container).run({
        input: {
          store_id: storeId,
          published_by: `mcp-approved:${decidedByUserId}`,
          expected_revision:
            typeof payload.expected_revision === "number"
              ? payload.expected_revision
              : undefined,
        },
      })
      return { published: true, publication_id: result.publication.id }
    }

    case "rollback_theme": {
      if (!storeId || typeof payload.publication_id !== "string") {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          "store_id e publication_id obrigatorios."
        )
      }
      const { result } = await rollbackThemeWorkflow(container).run({
        input: {
          store_id: storeId,
          publication_id: payload.publication_id,
          published_by: `mcp-approved:${decidedByUserId}`,
        },
      })
      return { rolled_back: true, publication_id: result.publication.id }
    }

    case "delete_product": {
      const productId = typeof payload.product_id === "string" ? payload.product_id : ""
      if (!productId) {
        throw new MedusaError(MedusaError.Types.INVALID_DATA, "product_id obrigatorio.")
      }
      await deleteProductsWorkflow(container).run({
        input: { ids: [productId] },
      })
      return { deleted: true, product_id: productId }
    }

    case "manage_product_variants": {
      const variantId = typeof payload.variant_id === "string" ? payload.variant_id : ""
      if (!variantId) {
        throw new MedusaError(MedusaError.Types.INVALID_DATA, "variant_id obrigatorio.")
      }
      await deleteProductVariantsWorkflow(container).run({
        input: { ids: [variantId] },
      })
      return { deleted: true, variant_id: variantId }
    }

    case "delete_collection": {
      const collectionId =
        typeof payload.collection_id === "string" ? payload.collection_id : ""
      if (!collectionId) {
        throw new MedusaError(MedusaError.Types.INVALID_DATA, "collection_id obrigatorio.")
      }
      await deleteCollectionsWorkflow(container).run({
        input: { ids: [collectionId] },
      })
      return { deleted: true, collection_id: collectionId }
    }

    case "delete_category": {
      const categoryId = typeof payload.category_id === "string" ? payload.category_id : ""
      if (!categoryId) {
        throw new MedusaError(MedusaError.Types.INVALID_DATA, "category_id obrigatorio.")
      }
      await deleteProductCategoriesWorkflow(container).run({
        input: [categoryId],
      })
      return { deleted: true, category_id: categoryId }
    }

    case "cancel_order": {
      const orderId = typeof payload.order_id === "string" ? payload.order_id : ""
      if (!orderId) {
        throw new MedusaError(MedusaError.Types.INVALID_DATA, "order_id obrigatorio.")
      }
      await cancelOrderWorkflow(container).run({
        input: { order_id: orderId },
      })
      return { cancelled: true, order_id: orderId }
    }

    case "set_store_status": {
      const status = payload.status === "suspended" ? "suspended" : "active"
      if (!storeId) {
        throw new MedusaError(MedusaError.Types.INVALID_DATA, "store_id obrigatorio.")
      }
      const { result } = await updateStoreStatusWorkflow(container).run({
        input: { store_id: storeId, status },
      })
      return { updated: true, store_id: storeId, status: result.store.status }
    }

    case "update_store_domain": {
      if (!storeId || typeof payload.primary_domain !== "string") {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          "store_id e primary_domain obrigatorios."
        )
      }
      const myshopService = container.resolve<MyshopModuleService>(MYSHOP_MODULE)
      const updated = await myshopService.updateMyshopStores({
        id: storeId,
        primary_domain: payload.primary_domain.trim().toLowerCase(),
      })
      return {
        updated: true,
        store_id: storeId,
        primary_domain: updated.primary_domain,
      }
    }

    case "provision_store": {
      const { result } = await provisionMyshopStoreWorkflow(container).run({
        input: {
          name: String(payload.name || ""),
          slug: String(payload.slug || ""),
          primary_domain: String(payload.primary_domain || ""),
          theme_id:
            typeof payload.theme_id === "string" ? payload.theme_id : undefined,
          default_country_code:
            typeof payload.default_country_code === "string"
              ? payload.default_country_code
              : "ao",
        },
      })
      return { provisioned: true, store_id: result.store.id, slug: result.store.slug }
    }

    case "create_promotion": {
      const promotionInput = payload.promotion as Record<string, unknown>
      if (!promotionInput) {
        throw new MedusaError(MedusaError.Types.INVALID_DATA, "Dados da promocao ausentes.")
      }
      const { result } = await createPromotionsWorkflow(container).run({
        input: {
          promotionsData: [promotionInput as unknown as CreatePromotionDTO],
        },
      })
      return { created: true, promotion_id: result?.[0]?.id ?? null }
    }

    case "update_promotion": {
      const promotionUpdate = payload.promotion as Record<string, unknown>
      if (!promotionUpdate) {
        throw new MedusaError(MedusaError.Types.INVALID_DATA, "Dados da promocao ausentes.")
      }
      const { result } = await updatePromotionsWorkflow(container).run({
        input: {
          promotionsData: [promotionUpdate as unknown as UpdatePromotionDTO],
        },
      })
      return { updated: true, promotion_id: result?.[0]?.id ?? null }
    }

    case "delete_promotion": {
      const promotionId =
        typeof payload.promotion_id === "string" ? payload.promotion_id : ""
      if (!promotionId) {
        throw new MedusaError(MedusaError.Types.INVALID_DATA, "promotion_id obrigatorio.")
      }
      await deletePromotionsWorkflow(container).run({
        input: { ids: [promotionId] },
      })
      return { deleted: true, promotion_id: promotionId }
    }

    case "update_variant_prices": {
      const rawVariantPrices = payload.variantPrices as Array<{
        variant_id: string
        product_id?: string
        prices: Array<{ currency_code: string; amount: number }>
      }>
      if (!Array.isArray(rawVariantPrices) || rawVariantPrices.length === 0) {
        throw new MedusaError(MedusaError.Types.INVALID_DATA, "variantPrices obrigatorio.")
      }
      const missingIds = rawVariantPrices
        .filter((item) => !item.product_id)
        .map((item) => item.variant_id)
      const productIdByVariant = new Map<string, string>()
      if (missingIds.length > 0) {
        const query = container.resolve(ContainerRegistrationKeys.QUERY)
        const { data: variants } = await query.graph({
          entity: "product_variant",
          fields: ["id", "product_id"],
          filters: { id: missingIds },
        })
        for (const variant of variants ?? []) {
          if (variant?.id && typeof variant.product_id === "string") {
            productIdByVariant.set(variant.id, variant.product_id)
          }
        }
      }
      const variantPrices = rawVariantPrices.map((item) => {
        const productId = item.product_id || productIdByVariant.get(item.variant_id)
        if (!productId) {
          throw new MedusaError(
            MedusaError.Types.NOT_FOUND,
            `Produto nao encontrado para a variante '${item.variant_id}'.`
          )
        }
        return {
          variant_id: item.variant_id,
          product_id: productId,
          prices: item.prices,
        }
      })
      await upsertVariantPricesWorkflow(container).run({
        input: { variantPrices, previousVariantIds: [] },
      })
      return { updated: true, variants_count: variantPrices.length }
    }

    case "capture_order_payment":
    case "refund_order_payment": {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Captura/reembolso automatico nao suportado pelo provedor AppyPay neste momento. Execute manualmente no painel financeiro."
      )
    }

    default:
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Acao pendente '${action.tool_name}' nao suportada.`
      )
  }
}

export async function approveAndExecuteMcpAction(
  container: MedusaContainer,
  actionId: string,
  decidedByUserId: string
) {
  const mcpService = container.resolve<McpModuleService>(MCP_MODULE)
  const action = await mcpService
    .retrieveMcpPendingAction(actionId)
    .catch(() => null)

  if (!action) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Pedido de aprovacao nao encontrado.")
  }
  if (action.status !== "pending") {
    throw new MedusaError(
      MedusaError.Types.CONFLICT,
      `Este pedido ja foi processado (estado atual: ${action.status}).`
    )
  }
  if (new Date(action.expires_at) <= new Date()) {
    await mcpService.updateMcpPendingActions({
      id: action.id,
      status: "expired",
      decided_by_user_id: decidedByUserId,
      decided_at: new Date(),
    })
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Pedido de aprovacao expirado. Peca ao agente para propor novamente."
    )
  }

  const expectedHash = computePayloadHash({
    toolName: action.tool_name,
    storeId: action.store_id,
    payload: action.payload_json,
  })
  if (expectedHash !== action.payload_hash) {
    await mcpService.updateMcpPendingActions({
      id: action.id,
      status: "failed",
      decided_by_user_id: decidedByUserId,
      decided_at: new Date(),
      execution_result_json: { error: "Payload hash mismatch" },
    })
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Integridade do pedido comprometida (hash divergente). Execucao abortada."
    )
  }

  await mcpService.updateMcpPendingActions({
    id: action.id,
    status: "approved",
    decided_by_user_id: decidedByUserId,
    decided_at: new Date(),
  })

  try {
    const executionResult = await executeApprovedPayload(
      container,
      action as {
        tool_name: string
        store_id: string | null
        payload_json: Record<string, unknown>
      },
      decidedByUserId
    )
    const updated = await mcpService.updateMcpPendingActions({
      id: action.id,
      status: "executed",
      execution_result_json: executionResult,
    })

    await recordMcpAudit(container, {
      correlationId: `mcp_appr_${action.id}`,
      grantId: action.grant_id,
      ownerUserId: decidedByUserId,
      clientId: action.client_id,
      storeId: action.store_id,
      toolName: action.tool_name,
      actionKind: "approval_exec",
      decision: "allowed",
      args: action.payload_json,
      resultSummary: `Aprovado e executado por ${decidedByUserId}.`,
    })

    return updated
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    await mcpService.updateMcpPendingActions({
      id: action.id,
      status: "failed",
      execution_result_json: { error: message },
    })
    await recordMcpAudit(container, {
      correlationId: `mcp_appr_${action.id}`,
      grantId: action.grant_id,
      ownerUserId: decidedByUserId,
      clientId: action.client_id,
      storeId: action.store_id,
      toolName: action.tool_name,
      actionKind: "approval_exec",
      decision: "error",
      resultSummary: message,
    })
    throw error
  }
}
