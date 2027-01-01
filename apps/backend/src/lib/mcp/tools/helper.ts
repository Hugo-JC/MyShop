import crypto from "crypto"
import type { MedusaContainer } from "@medusajs/framework/types"
import { recordMcpAudit } from "../audit"
import type { AuthenticatedMcpPrincipal } from "../auth"
import {
  MCP_ERROR_CODES,
  MCP_SCOPE_LABELS_PT,
  type McpDomain,
  type McpErrorCode,
  type McpRiskCategory,
  type McpScope,
} from "../constants"
import { checkMcpRateLimit, evaluateMcpPolicy } from "../policy-engine"
import { type AuthorizedStoreInfo, resolveMcpStoreContext } from "../store-context"

export type McpToolEnv = {
  container: MedusaContainer
  principal: AuthenticatedMcpPrincipal
  clientIp: string | null
}

export function mcpOk(data: Record<string, unknown>, text?: string) {
  return {
    content: [
      {
        type: "text" as const,
        text: text || JSON.stringify(data, null, 2),
      },
    ],
    structuredContent: data,
  }
}

export function mcpErr(
  code: McpErrorCode,
  message: string,
  extra?: Record<string, unknown>
) {
  const payload = { error: true, code, message, ...(extra || {}) }
  return {
    isError: true,
    content: [
      {
        type: "text" as const,
        text: JSON.stringify(payload, null, 2),
      },
    ],
    structuredContent: payload,
  }
}

export async function runGuardedTool(
  env: McpToolEnv,
  config: {
    toolName: string
    domain: McpDomain
    requiredScope: McpScope
    isWrite: boolean
    requiresStore: boolean
    storeSlug?: string | null
    riskHint?: McpRiskCategory
    args: unknown
  },
  handler: (ctx: {
    correlationId: string
    store: AuthorizedStoreInfo | null
  }) => Promise<ReturnType<typeof mcpOk> | ReturnType<typeof mcpErr>>
) {
  const correlationId = `mcp_req_${crypto.randomUUID()}`
  const startedAt = Date.now()

  let store: AuthorizedStoreInfo | null = null
  if (config.requiresStore) {
    const resolved = await resolveMcpStoreContext(
      env.container,
      env.principal,
      config.storeSlug
    )
    if (!resolved.ok) {
      await recordMcpAudit(env.container, {
        correlationId,
        grantId: env.principal.grantId,
        ownerUserId: env.principal.ownerUserId,
        clientId: env.principal.clientId,
        storeSlug: config.storeSlug ?? null,
        toolName: config.toolName,
        actionKind: config.isWrite ? "write" : "read",
        decision: "blocked_store_revoked",
        args: config.args,
        resultSummary: resolved.message,
        durationMs: Date.now() - startedAt,
        clientIp: env.clientIp,
      })
      return mcpErr(resolved.code, resolved.message, {
        correlation_id: correlationId,
        ...(resolved.availableStores
          ? { available_stores: resolved.availableStores }
          : {}),
      })
    }
    store = resolved.store
  }

  const rl = await checkMcpRateLimit({
    actorId: env.principal.ownerUserId,
    clientId: env.principal.clientId,
    storeId: store?.id ?? null,
  })
  if (!rl.ok) {
    await recordMcpAudit(env.container, {
      correlationId,
      grantId: env.principal.grantId,
      ownerUserId: env.principal.ownerUserId,
      clientId: env.principal.clientId,
      storeId: store?.id ?? null,
      storeSlug: store?.slug ?? null,
      toolName: config.toolName,
      actionKind: config.isWrite ? "write" : "read",
      decision: "rate_limited",
      args: config.args,
      resultSummary: `Rate limit excedido (${rl.retryAfterSeconds}s).`,
      durationMs: Date.now() - startedAt,
      clientIp: env.clientIp,
    })
    return mcpErr(
      MCP_ERROR_CODES.RATE_LIMITED,
      `Limite de pedidos excedido. Tente novamente em ${rl.retryAfterSeconds}s.`,
      { retry_after_seconds: rl.retryAfterSeconds, correlation_id: correlationId }
    )
  }

  const prePolicy = evaluateMcpPolicy({
    toolName: config.toolName,
    principal: env.principal,
    store,
    domain: config.domain,
    requiredScope: config.requiredScope,
    isWrite: config.isWrite,
  })
  if (prePolicy.decision === "block") {
    await recordMcpAudit(env.container, {
      correlationId,
      grantId: env.principal.grantId,
      ownerUserId: env.principal.ownerUserId,
      clientId: env.principal.clientId,
      storeId: store?.id ?? null,
      storeSlug: store?.slug ?? null,
      toolName: config.toolName,
      actionKind: config.isWrite ? "write" : "read",
      decision:
        prePolicy.code === MCP_ERROR_CODES.SCOPE_DENIED
          ? "blocked_scope"
          : "blocked_policy",
      args: config.args,
      resultSummary: prePolicy.message,
      durationMs: Date.now() - startedAt,
      clientIp: env.clientIp,
    })
    return mcpErr(prePolicy.code, prePolicy.message, {
      correlation_id: correlationId,
      ...(prePolicy.code === MCP_ERROR_CODES.SCOPE_DENIED
        ? {
            required_scope: config.requiredScope,
            required_permission: MCP_SCOPE_LABELS_PT[config.requiredScope],
            reauthorization_required: true,
          }
        : {}),
    })
  }

  try {
    const response = await handler({ correlationId, store })
    const isErr = Boolean((response as { isError?: boolean }).isError)
    const structured = (response as { structuredContent?: Record<string, unknown> })
      .structuredContent
    const decision =
      structured?.status === "pending_human_approval"
        ? "pending_approval"
        : isErr
          ? "error"
          : "allowed"

    if (decision !== "pending_approval") {
      await recordMcpAudit(env.container, {
        correlationId,
        grantId: env.principal.grantId,
        ownerUserId: env.principal.ownerUserId,
        clientId: env.principal.clientId,
        storeId: store?.id ?? null,
        storeSlug: store?.slug ?? null,
        toolName: config.toolName,
        actionKind:
          config.toolName === "switch_active_store"
            ? "context_switch"
            : config.isWrite
              ? "write"
              : "read",
        decision,
        args: config.args,
        resultSummary:
          typeof structured?.message === "string"
            ? structured.message
            : decision === "allowed"
              ? "OK"
              : "Erro",
        durationMs: Date.now() - startedAt,
        clientIp: env.clientIp,
      })
    }
    return response
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    await recordMcpAudit(env.container, {
      correlationId,
      grantId: env.principal.grantId,
      ownerUserId: env.principal.ownerUserId,
      clientId: env.principal.clientId,
      storeId: store?.id ?? null,
      storeSlug: store?.slug ?? null,
      toolName: config.toolName,
      actionKind: config.isWrite ? "write" : "read",
      decision: "error",
      args: config.args,
      resultSummary: message,
      durationMs: Date.now() - startedAt,
      clientIp: env.clientIp,
    })
    return mcpErr(
      MCP_ERROR_CODES.INTERNAL_ERROR,
      "Erro interno ao executar a ferramenta MCP. Consulte a auditoria pelo correlation_id.",
      { correlation_id: correlationId }
    )
  }
}

export function escapeLikePattern(raw: string): string {
  return raw.replace(/[\\%_]/g, "\\$&")
}

export function hasReservedMetadataKey(
  metadata?: Record<string, unknown> | null
): boolean {
  if (!metadata) return false
  return Object.keys(metadata).some(
    (key) => key.startsWith("myshop_") || key.startsWith("mystore_")
  )
}
