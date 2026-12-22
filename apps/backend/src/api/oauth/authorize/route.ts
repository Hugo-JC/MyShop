import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { getBackendEnv } from "../../../lib/env"
import { getMcpPublicUrls, parseScopeString } from "../../../lib/mcp/constants"
import { isRedirectUriAuthorized } from "../../../lib/mcp/cimd"
import { setOAuthTxCookie } from "../../../lib/mcp/oauth-tx"
import { resolveOAuthClient } from "../../../lib/mcp/oauth-clients"

const AuthorizeQuerySchema = z.object({
  response_type: z.literal("code"),
  client_id: z.string().trim().min(1).max(300),
  redirect_uri: z.string().trim().min(1).max(500),
  code_challenge: z.string().trim().min(43).max(128),
  code_challenge_method: z.literal("S256"),
  state: z.string().trim().min(1).max(512).optional(),
  scope: z.string().trim().max(512).optional(),
  resource: z.string().trim().max(500).optional(),
})

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "no-store")
  res.setHeader("Pragma", "no-cache")

  if (getBackendEnv().MCP_ENABLED !== "true") {
    return res.status(503).json({
      error: "temporarily_unavailable",
      error_description: "Servidor MCP desativado neste ambiente.",
    })
  }

  const parsed = AuthorizeQuerySchema.safeParse(req.query)
  if (!parsed.success) {
    return res.status(400).json({
      error: "invalid_request",
      error_description:
        "Parametros OAuth invalidos. PKCE S256 e response_type=code sao obrigatorios.",
    })
  }

  const urls = getMcpPublicUrls()
  const requestedResource = parsed.data.resource?.replace(/\/+$/, "")
  if (requestedResource && requestedResource !== urls.mcpResourceUrl) {
    return res.status(400).json({
      error: "invalid_target",
      error_description: `O parametro resource deve ser ${urls.mcpResourceUrl}.`,
    })
  }

  const client = await resolveOAuthClient(req.scope, parsed.data.client_id)
  if (!client || client.is_blocked) {
    return res.status(400).json({
      error: "invalid_client",
      error_description: "Cliente OAuth nao registado, inacessivel ou bloqueado.",
    })
  }

  if (!isRedirectUriAuthorized(parsed.data.redirect_uri, client.redirect_uris)) {
    return res.status(400).json({
      error: "invalid_redirect_uri",
      error_description: "redirect_uri nao autorizado para este cliente.",
    })
  }

  const normalizedScopes = parseScopeString(parsed.data.scope)
  const scopeString = normalizedScopes.join(" ")

  // Persist OAuth request in a signed, short-lived HttpOnly cookie because
  // Medusa Admin's /login redirect strips location.search when unauthenticated.
  setOAuthTxCookie(req, res, {
    client_id: parsed.data.client_id,
    redirect_uri: parsed.data.redirect_uri,
    code_challenge: parsed.data.code_challenge,
    code_challenge_method: "S256",
    scope: scopeString,
    resource: urls.mcpResourceUrl,
    ...(parsed.data.state ? { state: parsed.data.state } : {}),
  })

  const consentParams = new URLSearchParams({
    client_id: parsed.data.client_id,
    redirect_uri: parsed.data.redirect_uri,
    code_challenge: parsed.data.code_challenge,
    code_challenge_method: "S256",
    scope: scopeString,
    resource: urls.mcpResourceUrl,
  })
  if (parsed.data.state) {
    consentParams.set("state", parsed.data.state)
  }

  return res.redirect(302, `${urls.consentUiUrl}?${consentParams.toString()}`)
}
