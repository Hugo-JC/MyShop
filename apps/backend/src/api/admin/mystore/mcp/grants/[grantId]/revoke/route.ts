import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { recordMcpAudit } from "../../../../../../../lib/mcp/audit"
import { isMcpBearerRequest } from "../../../../../../../lib/mcp/auth"
import { MCP_MODULE } from "../../../../../../../modules/mcp"
import McpModuleService from "../../../../../../../modules/mcp/service"
import { getAdminActorId } from "../../../../../../../lib/store-ownership"
import { updateMcpClientGrantWorkflow } from "../../../../../../../workflows/mcp-mutations"

export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  if (isMcpBearerRequest(req)) {
    return res.status(403).json({
      type: "forbidden",
      message: "Tokens MCP nao podem revogar ligacoes.",
    })
  }

  const grantId = req.params.grantId
  const actorId = getAdminActorId(req)
  if (!actorId) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Sessao invalida.")
  }
  const mcpService = req.scope.resolve<McpModuleService>(MCP_MODULE)
  const existing = await mcpService
    .retrieveMcpClientGrant(grantId)
    .catch(() => null)
  if (!existing) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Ligacao MCP nao encontrada.")
  }
  if (existing.owner_user_id !== actorId) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Ligacao MCP nao encontrada.")
  }

  const body =
    req.body && typeof req.body === "object"
      ? (req.body as Record<string, unknown>)
      : {}
  const reason =
    typeof body.reason === "string" && body.reason.trim()
      ? body.reason.trim().slice(0, 200)
      : "Revogado manualmente no painel Admin"

  const { result: updated } = await updateMcpClientGrantWorkflow(req.scope).run({
    input: {
      id: existing.id,
      revoked_at: new Date(),
      revoked_by: actorId,
      revoke_reason: reason,
      refresh_token_hash: null,
    },
  })

  await recordMcpAudit(req.scope, {
    correlationId: `admin_mcp_revoke_${Date.now()}`,
    grantId: existing.id,
    ownerUserId: actorId,
    clientId: existing.client_id,
    toolName: "admin.mcp_grant.revoke",
    actionKind: "admin",
    decision: "allowed",
    resultSummary: reason,
  })

  return res.status(200).json({ ok: true, grant_id: updated.id, revoked_at: updated.revoked_at })
}
