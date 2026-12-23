import type { MedusaContainer } from "@medusajs/framework/types"
import type { MedusaRequest } from "@medusajs/framework/http"
import { MCP_MODULE } from "../../modules/mcp"
import McpModuleService from "../../modules/mcp/service"
import {
  getMcpPublicUrls,
  MCP_SCOPES,
  MCP_PAT_PREFIX,
  type McpScope,
  normalizeStringArray,
  parseScopeString,
} from "./constants"
import { hashPatToken, verifyMcpAccessToken } from "./crypto"

export type AuthenticatedMcpPrincipal = {
  grantId: string
  grantType: "oauth" | "pat"
  ownerUserId: string
  clientId: string
  label: string | null
  scopes: McpScope[]
  allowedStoreMode: "all_authorized" | "selected"
  allowedStoreIds: string[]
  activeStoreId: string | null
}

export function buildWwwAuthenticateHeader(
  error?: string,
  description?: string
): string {
  const { protectedResourceMetadataUrl } = getMcpPublicUrls()
  const parts = [
    `Bearer realm="myshop-mcp"`,
    `resource_metadata="${protectedResourceMetadataUrl}"`,
    `scope="${MCP_SCOPES.join(" ")}"`,
  ]
  if (error && error !== "missing_token") {
    parts.push(`error="${error}"`)
    if (description) {
      parts.push(`error_description="${description.replace(/"/g, "'")}"`)
    }
  }
  return parts.join(", ")
}

export function extractBearerToken(req: MedusaRequest): string | null {
  const header = req.headers.authorization
  if (typeof header !== "string") return null
  const match = header.match(/^Bearer\s+(.+)$/i)
  return match?.[1]?.trim() || null
}

export function isMcpBearerRequest(req: MedusaRequest): boolean {
  const token = extractBearerToken(req)
  if (!token) return false
  if (token.startsWith(MCP_PAT_PREFIX)) return true
  return token.split(".").length === 3
}

export async function authenticateMcpRequest(
  container: MedusaContainer,
  req: MedusaRequest
): Promise<
  | { ok: true; principal: AuthenticatedMcpPrincipal }
  | { ok: false; code: "missing_token" | "invalid_token"; message: string }
> {
  const token = extractBearerToken(req)
  if (!token) {
    return {
      ok: false,
      code: "missing_token",
      message: "Token Bearer obrigatorio para aceder ao servidor MCP.",
    }
  }

  const mcpService = container.resolve<McpModuleService>(MCP_MODULE)
  const now = new Date()

  if (token.startsWith(MCP_PAT_PREFIX)) {
    const tokenHash = hashPatToken(token)
    const grants = await mcpService.listMcpClientGrants(
      { token_hash: tokenHash, grant_type: "pat" },
      { take: 1 }
    )
    const grant = grants[0]
    if (!grant) {
      return {
        ok: false,
        code: "invalid_token",
        message: "Chave MCP invalida.",
      }
    }
    if (grant.revoked_at) {
      return {
        ok: false,
        code: "invalid_token",
        message: "Chave MCP revogada no painel Admin.",
      }
    }
    if (grant.expires_at && new Date(grant.expires_at) <= now) {
      return {
        ok: false,
        code: "invalid_token",
        message: "Chave MCP expirada.",
      }
    }

    await mcpService
      .updateMcpClientGrants({ id: grant.id, last_used_at: now })
      .catch(() => undefined)

    return {
      ok: true,
      principal: {
        grantId: grant.id,
        grantType: "pat",
        ownerUserId: grant.owner_user_id,
        clientId: grant.client_id,
        label: grant.label ?? null,
        scopes: normalizeStringArray(grant.scopes) as McpScope[],
        allowedStoreMode: grant.allowed_store_mode,
        allowedStoreIds: normalizeStringArray(grant.allowed_store_ids),
        activeStoreId: grant.active_store_id ?? null,
      },
    }
  }

  const { issuer, mcpResourceUrl } = getMcpPublicUrls()
  const claims = await verifyMcpAccessToken(token, issuer, mcpResourceUrl)
  if (!claims) {
    return {
      ok: false,
      code: "invalid_token",
      message: "Access token OAuth invalido ou expirado.",
    }
  }

  const grant = await mcpService
    .retrieveMcpClientGrant(claims.grant_id)
    .catch(() => null)
  if (!grant) {
    return {
      ok: false,
      code: "invalid_token",
      message: "Sessao OAuth nao encontrada.",
    }
  }
  if (grant.revoked_at) {
    return {
      ok: false,
      code: "invalid_token",
      message: "Sessao OAuth revogada pelo lojista.",
    }
  }
  if (grant.expires_at && new Date(grant.expires_at) <= now) {
    return {
      ok: false,
      code: "invalid_token",
      message: "Sessao OAuth expirada.",
    }
  }
  if (grant.owner_user_id !== claims.sub || grant.client_id !== claims.client_id) {
    return {
      ok: false,
      code: "invalid_token",
      message: "Claims do token nao correspondem a sessao ativa.",
    }
  }

  const clients = await mcpService.listMcpOauthClients(
    { client_id: grant.client_id },
    { take: 1 }
  )
  if (clients[0]?.is_blocked) {
    return {
      ok: false,
      code: "invalid_token",
      message: "Cliente OAuth bloqueado pelo administrador.",
    }
  }

  const tokenScopes = parseScopeString(claims.scope)
  const grantScopes = new Set(normalizeStringArray(grant.scopes))
  const effectiveScopes = tokenScopes.filter((s) => grantScopes.has(s))

  await mcpService
    .updateMcpClientGrants({ id: grant.id, last_used_at: now })
    .catch(() => undefined)

  return {
    ok: true,
    principal: {
      grantId: grant.id,
      grantType: "oauth",
      ownerUserId: grant.owner_user_id,
      clientId: grant.client_id,
      label: grant.label ?? null,
      scopes: effectiveScopes,
      allowedStoreMode: grant.allowed_store_mode,
      allowedStoreIds: normalizeStringArray(grant.allowed_store_ids),
      activeStoreId: grant.active_store_id ?? null,
    },
  }
}
