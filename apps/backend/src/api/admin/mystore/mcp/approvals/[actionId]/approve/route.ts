import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { isMcpBearerRequest } from "../../../../../../../../lib/mcp/auth"
import { approveAndExecuteMcpAction } from "../../../../../../../../lib/mcp/approvals"

export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  if (isMcpBearerRequest(req)) {
    return res.status(403).json({
      type: "forbidden",
      message: "Tokens MCP nao podem autoaprovar acoes pendentes.",
    })
  }

  const actionId = req.params.actionId
  const actorId = req.auth_context?.actor_id || "admin"
  const updated = await approveAndExecuteMcpAction(req.scope, actionId, actorId)

  return res.status(200).json({
    ok: true,
    action: updated,
  })
}
