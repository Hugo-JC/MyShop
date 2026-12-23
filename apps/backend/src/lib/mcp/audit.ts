import type { MedusaContainer } from "@medusajs/framework/types"
import { MCP_MODULE } from "../../modules/mcp"
import McpModuleService from "../../modules/mcp/service"
import { hashIpAddress, sanitizeAuditArgs } from "./crypto"

export type McpAuditActionKind =
  | "read"
  | "write"
  | "approval_request"
  | "approval_exec"
  | "context_switch"
  | "auth"
  | "admin"

export type McpAuditDecision =
  | "allowed"
  | "pending_approval"
  | "blocked_policy"
  | "blocked_store_revoked"
  | "blocked_scope"
  | "rate_limited"
  | "error"

export async function recordMcpAudit(
  container: MedusaContainer,
  entry: {
    correlationId: string
    grantId?: string | null
    ownerUserId?: string | null
    clientId?: string | null
    storeId?: string | null
    storeSlug?: string | null
    toolName: string
    actionKind: McpAuditActionKind
    decision: McpAuditDecision
    args?: unknown
    resultSummary?: string | null
    durationMs?: number
    clientIp?: string | null
  }
): Promise<void> {
  try {
    const mcpService = container.resolve<McpModuleService>(MCP_MODULE)
    await mcpService.createMcpAuditLogs({
      correlation_id: entry.correlationId,
      grant_id: entry.grantId ?? null,
      owner_user_id: entry.ownerUserId ?? null,
      client_id: entry.clientId ?? null,
      store_id: entry.storeId ?? null,
      store_slug: entry.storeSlug ?? null,
      tool_name: entry.toolName,
      action_kind: entry.actionKind,
      decision: entry.decision,
      sanitized_args:
        entry.args !== undefined
          ? (sanitizeAuditArgs(entry.args) as Record<string, unknown>)
          : null,
      result_summary: entry.resultSummary ? entry.resultSummary.slice(0, 500) : null,
      duration_ms: Math.max(0, Math.round(entry.durationMs ?? 0)),
      ip_hash: hashIpAddress(entry.clientIp),
    })
  } catch {
    // Audit write must never crash the primary response path.
  }
}
