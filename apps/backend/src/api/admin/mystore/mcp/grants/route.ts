import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { isMcpBearerRequest } from "../../../../../lib/mcp/auth"
import { normalizeStringArray } from "../../../../../lib/mcp/constants"
import { MCP_MODULE } from "../../../../../modules/mcp"
import McpModuleService from "../../../../../modules/mcp/service"
import { MYSHOP_MODULE } from "../../../../../modules/myshop"
import MyshopModuleService from "../../../../../modules/myshop/service"
import { getAdminActorId } from "../../../../../lib/store-ownership"

export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  if (isMcpBearerRequest(req)) {
    return res.status(403).json({
      type: "forbidden",
      message: "Tokens MCP nao podem listar sessoes e chaves.",
    })
  }

  const mcpService = req.scope.resolve<McpModuleService>(MCP_MODULE)
  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const actorId = getAdminActorId(req)
  if (!actorId) {
    return res.status(401).json({ message: "Sessao invalida." })
  }

  const [grants, clients, stores] = await Promise.all([
    mcpService.listMcpClientGrants(
      { owner_user_id: actorId },
      { take: 100, order: { created_at: "DESC" } }
    ),
    mcpService.listMcpOauthClients({}, { take: 200 }),
    myshopService.listMyshopStores(
    { owner_user_id: getAdminActorId(req) ?? "__no_owner__" }, { take: 200 }),
  ])

  const clientMap = new Map(clients.map((c) => [c.client_id, c]))
  const storeMap = new Map(stores.map((s) => [s.id, s]))

  return res.status(200).json({
    grants: grants.map((g) => {
      const client = clientMap.get(g.client_id)
      const activeStore = g.active_store_id ? storeMap.get(g.active_store_id) : null
      return {
        id: g.id,
        grant_type: g.grant_type,
        owner_user_id: g.owner_user_id,
        client_id: g.client_id,
        client_name: g.label || client?.client_name || g.client_id,
        token_prefix: g.token_prefix,
        scopes: normalizeStringArray(g.scopes),
        allowed_store_mode: g.allowed_store_mode,
        allowed_store_ids: normalizeStringArray(g.allowed_store_ids),
        active_store: activeStore
          ? { id: activeStore.id, slug: activeStore.slug, name: activeStore.name }
          : null,
        expires_at: g.expires_at,
        last_used_at: g.last_used_at,
        revoked_at: g.revoked_at,
        revoke_reason: g.revoke_reason,
        created_at: g.created_at,
      }
    }),
  })
}
