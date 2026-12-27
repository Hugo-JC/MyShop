import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import { recordMcpAudit } from "../../../../../../../lib/mcp/audit"
import { isMcpBearerRequest } from "../../../../../../../lib/mcp/auth"
import { MCP_MODULE } from "../../../../../../../modules/mcp"
import McpModuleService from "../../../../../../../modules/mcp/service"
import { getAdminActorId } from "../../../../../../../lib/store-ownership"
import { MYSHOP_MODULE } from "../../../../../../../modules/myshop"
import MyshopModuleService from "../../../../../../../modules/myshop/service"
import { updateMcpPendingActionWorkflow } from "../../../../../../../workflows/mcp-mutations"

const RejectSchema = z
  .object({
    reason: z.string().trim().max(300).optional(),
  })
  .optional()

export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  if (isMcpBearerRequest(req)) {
    return res.status(403).json({
      type: "forbidden",
      message: "Tokens MCP nao podem rejeitar acoes pendentes.",
    })
  }

  const parsed = RejectSchema.safeParse(req.body)
  const reason = parsed.success ? parsed.data?.reason : undefined
  const actionId = req.params.actionId
  const actorId = getAdminActorId(req)
  if (!actorId) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Sessao invalida.")
  }

  const mcpService = req.scope.resolve<McpModuleService>(MCP_MODULE)
  const action = await mcpService
    .retrieveMcpPendingAction(actionId)
    .catch(() => null)

  if (!action) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Pedido de aprovacao nao encontrado."
    )
  }
  if (!action.store_id || action.requested_by_user_id !== actorId) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Pedido de aprovacao nao encontrado."
    )
  }
  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const [store] = await myshopService.listMyshopStores(
    { id: action.store_id, owner_user_id: actorId },
    { select: ["id", "owner_user_id"], take: 1 }
  )
  if (!store || store.owner_user_id !== actorId) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Pedido de aprovacao nao encontrado."
    )
  }

  if (action.status !== "pending") {
    throw new MedusaError(
      MedusaError.Types.CONFLICT,
      `Este pedido ja foi processado (estado atual: ${action.status}).`
    )
  }

  const { result: updated } = await updateMcpPendingActionWorkflow(req.scope).run({
    input: {
      id: action.id,
      status: "rejected",
      decided_by_user_id: actorId,
      decided_at: new Date(),
      execution_result_json: reason ? { rejected_reason: reason } : null,
    },
  })

  await recordMcpAudit(req.scope, {
    correlationId: `mcp_rej_${action.id}`,
    grantId: action.grant_id,
    ownerUserId: actorId,
    clientId: action.client_id,
    storeId: action.store_id,
    toolName: action.tool_name,
    actionKind: "approval_exec",
    decision: "blocked_policy",
    args: reason ? { reason } : undefined,
    resultSummary: reason
      ? `Rejeitado por ${actorId}: ${reason}`
      : `Rejeitado por ${actorId}.`,
  })

  return res.status(200).json({
    ok: true,
    action: updated,
  })
}
