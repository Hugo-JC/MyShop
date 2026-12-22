import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { getBackendEnv } from "../../../../lib/env"
import { isValidRedirectUri } from "../../../../lib/mcp/cimd"
import { generateOpaqueToken } from "../../../../lib/mcp/crypto"
import { MCP_MODULE } from "../../../../modules/mcp"
import McpModuleService from "../../../../modules/mcp/service"

const DcrSchema = z.object({
  client_name: z.string().trim().min(1).max(80).default("Cliente MCP"),
  redirect_uris: z.array(z.string().trim().min(1)).min(1).max(10),
  client_uri: z.string().trim().url().max(300).optional(),
  logo_uri: z.string().trim().url().max(300).optional(),
  grant_types: z.array(z.string()).optional(),
  response_types: z.array(z.string()).optional(),
  token_endpoint_auth_method: z.string().optional(),
})

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  if (getBackendEnv().MCP_ALLOW_DCR !== "true") {
    return res.status(403).json({
      error: "registration_disabled",
      error_description:
        "Dynamic Client Registration desativado neste servidor. Utilize Client ID Metadata Documents (CIMD).",
    })
  }

  const parsed = DcrSchema.safeParse(req.body)
  if (!parsed.success) {
    return res.status(400).json({
      error: "invalid_client_metadata",
      error_description: parsed.error.issues.map((i) => i.message).join("; "),
    })
  }

  const validUris = Array.from(new Set(parsed.data.redirect_uris)).filter(
    isValidRedirectUri
  )
  if (validUris.length === 0 || validUris.length !== new Set(parsed.data.redirect_uris).size) {
    return res.status(400).json({
      error: "invalid_redirect_uri",
      error_description:
        "Todos os redirect_uris devem usar https:// (ou http://localhost para CLIs).",
    })
  }

  const clientUri =
    parsed.data.client_uri && parsed.data.client_uri.startsWith("https://")
      ? parsed.data.client_uri
      : null
  const logoUri =
    parsed.data.logo_uri && parsed.data.logo_uri.startsWith("https://")
      ? parsed.data.logo_uri
      : null

  const clientId = generateOpaqueToken("mcp_cli_", 18)
  const mcpService = req.scope.resolve<McpModuleService>(MCP_MODULE)
  await mcpService.createMcpOauthClients({
    client_id: clientId,
    registration_type: "dcr",
    client_name: parsed.data.client_name,
    redirect_uris: validUris as unknown as Record<string, unknown>,
    client_uri: clientUri,
    logo_uri: logoUri,
    metadata_fetched_at: new Date(),
    is_blocked: false,
  })

  return res.status(201).json({
    client_id: clientId,
    client_name: parsed.data.client_name,
    redirect_uris: validUris,
    grant_types: ["authorization_code", "refresh_token"],
    response_types: ["code"],
    token_endpoint_auth_method: "none",
    client_id_issued_at: Math.floor(Date.now() / 1000),
  })
}
