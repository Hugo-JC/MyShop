import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { getMcpPublicUrls, MCP_SCOPES } from "../../../../lib/mcp/constants"

export async function OPTIONS(_req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Access-Control-Allow-Origin", "*")
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS")
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Accept, MCP-Protocol-Version")
  return res.status(204).end()
}

export async function GET(_req: MedusaRequest, res: MedusaResponse) {
  const urls = getMcpPublicUrls()
  res.setHeader("Access-Control-Allow-Origin", "*")
  res.setHeader("Cache-Control", "public, max-age=300")
  return res.status(200).json({
    resource: urls.mcpResourceUrl,
    authorization_servers: [urls.issuer],
    bearer_methods_supported: ["header"],
    scopes_supported: [...MCP_SCOPES],
    resource_name: "MyShop Multi-Store MCP Server",
  })
}
