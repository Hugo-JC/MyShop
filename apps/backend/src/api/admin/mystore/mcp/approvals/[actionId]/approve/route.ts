import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { isMcpBearerRequest } from "../../../../../../../lib/mcp/auth"
import { approveAndExecuteMcpAction } from "../../../../../../../lib/mcp/approvals"
import { getAdminActorId } from "../../../../../../../lib/store-ownership"
import { MCP_MODULE } from "../../../../../../../modules/mcp"
import McpModuleService from "../../../../../../../modules/mcp/service"
import { MYSHOP_MODULE } from "../../../../../../../modules/myshop"
import MyshopModuleService from "../../../../../../../modules/myshop/service"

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
  const actorId = getAdminActorId(req)
  if (!actorId) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Sessao invalida.")
  }
  const mcpService = req.scope.resolve<McpModuleService>(MCP_MODULE)
  const action = await mcpService.retrieveMcpPendingAction(actionId).catch(() => null)
  if (!action?.store_id || action.requested_by_user_id !== actorId) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Pedido de aprovacao nao encontrado.")
  }
  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const [store] = await myshopService.listMyshopStores(
    { id: action.store_id, owner_user_id: actorId },
    { select: ["id", "owner_user_id"], take: 1 }
  )
  if (!store || store.owner_user_id !== actorId) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Pedido de aprovacao nao encontrado.")
  }
  const updated = await approveAndExecuteMcpAction(req.scope, actionId, actorId)

  return res.status(200).json({
    ok: true,
    action: updated,
  })
}
