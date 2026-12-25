import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { isMcpBearerRequest } from "../../../../../lib/mcp/auth"
import { MCP_MODULE } from "../../../../../modules/mcp"
import McpModuleService from "../../../../../modules/mcp/service"
import { MedusaError } from "@medusajs/framework/utils"
import { getAdminActorId } from "../../../../../lib/store-ownership"

const ALLOWED_DECISIONS = new Set([
  "allowed",
  "pending_approval",
  "blocked_policy",
  "blocked_store_revoked",
  "blocked_scope",
  "rate_limited",
  "error",
])

export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  if (isMcpBearerRequest(req)) {
    return res.status(403).json({
      type: "forbidden",
      message: "Tokens MCP nao podem aceder aos registos completos de auditoria Admin.",
    })
  }
  const actorId = getAdminActorId(req)
  if (!actorId) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Sessao invalida.")
  }

  const storeId =
    typeof req.query.store_id === "string" ? req.query.store_id.trim() : ""
  const clientId =
    typeof req.query.client_id === "string" ? req.query.client_id.trim() : ""
  const toolName =
    typeof req.query.tool_name === "string" ? req.query.tool_name.trim() : ""
  const decision =
    typeof req.query.decision === "string" ? req.query.decision.trim() : ""

  const rawLimit = Number(req.query.limit ?? 50)
  const rawOffset = Number(req.query.offset ?? 0)
  const take =
    Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(Math.floor(rawLimit), 200) : 50
  const skip =
    Number.isFinite(rawOffset) && rawOffset >= 0 ? Math.floor(rawOffset) : 0

  const filters: Record<string, unknown> = { owner_user_id: actorId }
  if (storeId) filters.store_id = storeId
  if (clientId) filters.client_id = clientId
  if (toolName) filters.tool_name = toolName
  if (decision && ALLOWED_DECISIONS.has(decision)) {
    filters.decision = decision
  }

  const mcpService = req.scope.resolve<McpModuleService>(MCP_MODULE)
  const [logs, count] = await mcpService.listAndCountMcpAuditLogs(filters, {
    take,
    skip,
    order: { created_at: "DESC" },
  })

  return res.status(200).json({
    logs,
    count,
    limit: take,
    offset: skip,
  })
}
