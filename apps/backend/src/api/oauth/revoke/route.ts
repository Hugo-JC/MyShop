import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MCP_PAT_PREFIX } from "../../../lib/mcp/constants"
import { hashPatToken, hashSha256 } from "../../../lib/mcp/crypto"
import { MCP_MODULE } from "../../../modules/mcp"
import McpModuleService from "../../../modules/mcp/service"
import { updateMcpClientGrantWorkflow } from "../../../workflows/mcp-mutations"

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body =
    req.body && typeof req.body === "object"
      ? (req.body as Record<string, unknown>)
      : {}
  const token = typeof body.token === "string" ? body.token.trim() : ""

  if (token) {
    const mcpService = req.scope.resolve<McpModuleService>(MCP_MODULE)
    if (token.startsWith(MCP_PAT_PREFIX)) {
      const hash = hashPatToken(token)
      const grants = await mcpService.listMcpClientGrants(
        { token_hash: hash, grant_type: "pat" },
        { take: 1 }
      )
      if (grants[0] && !grants[0].revoked_at) {
        await updateMcpClientGrantWorkflow(req.scope).run({
          input: {
            id: grants[0].id,
            revoked_at: new Date(),
            revoke_reason: "oauth_revoke_endpoint",
          },
        })
      }
    } else if (token.startsWith("msmcp_rt_")) {
      const hash = hashSha256(token)
      const grants = await mcpService.listMcpClientGrants(
        { refresh_token_hash: hash, grant_type: "oauth" },
        { take: 1 }
      )
      if (grants[0] && !grants[0].revoked_at) {
        await updateMcpClientGrantWorkflow(req.scope).run({
          input: {
            id: grants[0].id,
            revoked_at: new Date(),
            revoke_reason: "oauth_revoke_endpoint",
          },
        })
      }
    }
  }

  // RFC 7009: always return 200 OK even for unknown tokens.
  return res.status(200).json({ revoked: true })
}
