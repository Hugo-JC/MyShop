import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { LATEST_PROTOCOL_VERSION, type McpServer } from "@modelcontextprotocol/server"
import { getBackendEnv } from "../../../../../lib/env"
import { isMcpBearerRequest } from "../../../../../lib/mcp/auth"
import { getMcpPublicUrls } from "../../../../../lib/mcp/constants"
import { registerAllMcpTools } from "../../../../../lib/mcp/tools/register-all"

type McpToolInfo = {
  name: string
  title: string | null
  description: string
}

let cachedTools: McpToolInfo[] | null = null

// As ferramentas são declaradas ao registar o servidor MCP; um registador mínimo
// capta os nomes e descrições sem precisar de um pedido autenticado.
function listMcpTools(): McpToolInfo[] {
  if (cachedTools) return cachedTools
  const tools: McpToolInfo[] = []
  const registrar = {
    registerTool(
      name: string,
      config?: { title?: string; description?: string }
    ) {
      tools.push({
        name,
        title: config?.title ?? null,
        description: config?.description ?? "",
      })
    },
  }
  registerAllMcpTools(registrar as unknown as McpServer, {} as never)
  cachedTools = tools
  return tools
}

export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  if (isMcpBearerRequest(req)) {
    return res.status(403).json({
      type: "forbidden",
      message: "Tokens MCP nao podem aceder ao estado do servidor no Admin.",
    })
  }

  const env = getBackendEnv()
  const urls = getMcpPublicUrls()

  return res.status(200).json({
    enabled: env.MCP_ENABLED === "true",
    server_name: "myshop-angola-mcp",
    server_version: "1.0.0",
    protocol_version: LATEST_PROTOCOL_VERSION,
    mcp_url: urls.mcpResourceUrl,
    oauth_issuer: urls.issuer,
    tools: listMcpTools(),
  })
}
