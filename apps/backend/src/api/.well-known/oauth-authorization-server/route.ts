import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { getBackendEnv } from "../../../lib/env"
import { getMcpPublicUrls, MCP_SCOPES } from "../../../lib/mcp/constants"

export async function OPTIONS(_req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Access-Control-Allow-Origin", "*")
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS")
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Accept, MCP-Protocol-Version")
  return res.status(204).end()
}

export async function GET(_req: MedusaRequest, res: MedusaResponse) {
  const urls = getMcpPublicUrls()
  const allowDcr = getBackendEnv().MCP_ALLOW_DCR === "true"

  res.setHeader("Access-Control-Allow-Origin", "*")
  res.setHeader("Cache-Control", "public, max-age=300")
  return res.status(200).json({
    issuer: urls.issuer,
    authorization_endpoint: urls.authorizationEndpoint,
    token_endpoint: urls.tokenEndpoint,
    revocation_endpoint: urls.revocationEndpoint,
    jwks_uri: urls.jwksUri,
    ...(allowDcr ? { registration_endpoint: urls.registrationEndpoint } : {}),
    scopes_supported: [...MCP_SCOPES],
    response_types_supported: ["code"],
    response_modes_supported: ["query"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    token_endpoint_auth_methods_supported: ["none"],
    code_challenge_methods_supported: ["S256"],
    client_id_metadata_document_supported: true,
    revocation_endpoint_auth_methods_supported: ["none"],
  })
}
