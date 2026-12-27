import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import { recordMcpAudit } from "../../../lib/mcp/audit"
import {
  getMcpPublicUrls,
  MCP_ACCESS_TOKEN_TTL_SECONDS,
  MCP_REFRESH_TOKEN_TTL_SECONDS,
  type McpScope,
  normalizeStringArray,
} from "../../../lib/mcp/constants"
import {
  generateOpaqueToken,
  hashSha256,
  signMcpAccessToken,
  verifyPkceS256,
} from "../../../lib/mcp/crypto"
import { dispatchOAuthCompletionEvent } from "../../../lib/mcp/oauth-webhook"
import { MCP_MODULE } from "../../../modules/mcp"
import McpModuleService from "../../../modules/mcp/service"
import {
  createMcpClientGrantWorkflow,
  updateMcpClientGrantWorkflow,
  updateMcpOauthAuthCodeWorkflow,
} from "../../../workflows/mcp-mutations"

const AuthCodeGrantSchema = z.object({
  grant_type: z.literal("authorization_code"),
  code: z.string().trim().min(10).max(256),
  redirect_uri: z.string().trim().min(1).max(500),
  client_id: z.string().trim().min(1).max(300),
  code_verifier: z.string().trim().min(43).max(128),
  resource: z.string().trim().max(500).optional(),
})

const RefreshGrantSchema = z.object({
  grant_type: z.literal("refresh_token"),
  refresh_token: z.string().trim().min(10).max(256),
  client_id: z.string().trim().min(1).max(300).optional(),
  resource: z.string().trim().max(500).optional(),
})

function applyOAuthCorsHeaders(res: MedusaResponse) {
  res.setHeader("Access-Control-Allow-Origin", "*")
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS")
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, Accept")
}

function logTokenRejection(
  req: MedusaRequest,
  reason: string,
  grantType?: string
) {
  try {
    const logger = req.scope.resolve(ContainerRegistrationKeys.LOGGER) as
      | { warn?: (msg: string) => void }
      | undefined
    logger?.warn?.(
      `[mcp-oauth] POST /oauth/token rejected: reason=${reason} grant_type=${grantType || "unknown"}`
    )
  } catch {
    // never fail OAuth response because of logging
  }
}

function sendOAuthError(
  req: MedusaRequest,
  res: MedusaResponse,
  status: number,
  error: string,
  description: string,
  reason: string,
  grantType?: string
) {
  logTokenRejection(req, reason, grantType)
  applyOAuthCorsHeaders(res)
  res.setHeader("Cache-Control", "no-store")
  res.setHeader("Pragma", "no-cache")
  return res.status(status).json({ error, error_description: description })
}

export async function OPTIONS(_req: MedusaRequest, res: MedusaResponse) {
  applyOAuthCorsHeaders(res)
  res.setHeader("Allow", "POST, OPTIONS")
  return res.status(204).end()
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  applyOAuthCorsHeaders(res)
  res.setHeader("Cache-Control", "no-store")
  res.setHeader("Pragma", "no-cache")

  const body =
    req.body && typeof req.body === "object"
      ? (req.body as Record<string, unknown>)
      : {}
  const grantType = typeof body.grant_type === "string" ? body.grant_type : ""
  const mcpService = req.scope.resolve<McpModuleService>(MCP_MODULE)
  const urls = getMcpPublicUrls()

  if (grantType === "authorization_code") {
    const parsed = AuthCodeGrantSchema.safeParse(body)
    if (!parsed.success) {
      return sendOAuthError(
        req,
        res,
        400,
        "invalid_request",
        "Parametros de token invalidos.",
        "schema_invalid",
        grantType
      )
    }

    const codeHash = hashSha256(parsed.data.code)
    const codes = await mcpService.listMcpOauthAuthCodes(
      { code_hash: codeHash },
      { take: 1 }
    )
    const authCode = codes[0]
    if (!authCode || authCode.consumed_at) {
      return sendOAuthError(
        req,
        res,
        400,
        "invalid_grant",
        "Codigo de autorizacao invalido ou ja utilizado.",
        !authCode ? "code_not_found" : "code_already_consumed",
        grantType
      )
    }
    if (new Date(authCode.expires_at) <= new Date()) {
      return sendOAuthError(
        req,
        res,
        400,
        "invalid_grant",
        "Codigo de autorizacao expirado.",
        "code_expired",
        grantType
      )
    }
    if (
      authCode.client_id !== parsed.data.client_id ||
      authCode.redirect_uri !== parsed.data.redirect_uri
    ) {
      return sendOAuthError(
        req,
        res,
        400,
        "invalid_grant",
        "client_id ou redirect_uri nao corresponde ao pedido original.",
        authCode.client_id !== parsed.data.client_id
          ? "client_id_mismatch"
          : "redirect_uri_mismatch",
        grantType
      )
    }
    const requestedResource = parsed.data.resource?.replace(/\/+$/, "")
    if (requestedResource && requestedResource !== authCode.resource) {
      return sendOAuthError(
        req,
        res,
        400,
        "invalid_target",
        "Parametro resource nao corresponde ao codigo emitido.",
        "resource_mismatch",
        grantType
      )
    }
    if (!verifyPkceS256(parsed.data.code_verifier, authCode.code_challenge)) {
      return sendOAuthError(
        req,
        res,
        400,
        "invalid_grant",
        "Validacao PKCE S256 falhou.",
        "pkce_failed",
        grantType
      )
    }

    const clients = await mcpService.listMcpOauthClients(
      { client_id: authCode.client_id },
      { take: 1 }
    )
    if (clients[0]?.is_blocked) {
      await updateMcpOauthAuthCodeWorkflow(req.scope).run({
        input: {
          id: authCode.id,
          consumed_at: new Date(),
        },
      })
      return sendOAuthError(
        req,
        res,
        403,
        "invalid_client",
        "Cliente OAuth bloqueado pelo administrador.",
        "client_blocked",
        grantType
      )
    }

    await updateMcpOauthAuthCodeWorkflow(req.scope).run({
      input: {
        id: authCode.id,
        consumed_at: new Date(),
      },
    })

    const scopes = normalizeStringArray(authCode.scopes) as McpScope[]
    const allowedStoreIds = normalizeStringArray(authCode.allowed_store_ids)
    const rawRefresh = generateOpaqueToken("msmcp_rt_", 32)
    const refreshHash = hashSha256(rawRefresh)
    const refreshFamilyId = generateOpaqueToken("fam_", 12)
    const expiresAt = new Date(Date.now() + MCP_REFRESH_TOKEN_TTL_SECONDS * 1000)

    const { result: grant } = await createMcpClientGrantWorkflow(req.scope).run({
      input: {
        grant_type: "oauth",
        owner_user_id: authCode.user_id,
        client_id: authCode.client_id,
        label: null,
        token_prefix: null,
        token_hash: null,
        refresh_token_hash: refreshHash,
        refresh_family_id: refreshFamilyId,
        scopes: scopes as unknown as Record<string, unknown>,
        allowed_store_mode: "selected",
        allowed_store_ids: allowedStoreIds as unknown as Record<string, unknown>,
        active_store_id: allowedStoreIds.length === 1 ? allowedStoreIds[0] : null,
        expires_at: expiresAt,
        last_used_at: new Date(),
        revoked_at: null,
        revoked_by: null,
        revoke_reason: null,
      },
    })

    const accessToken = await signMcpAccessToken({
      userId: authCode.user_id,
      clientId: authCode.client_id,
      grantId: grant.id,
      scopes,
      issuer: urls.issuer,
      audience: urls.mcpResourceUrl,
      ttlSeconds: MCP_ACCESS_TOKEN_TTL_SECONDS,
    })

    await recordMcpAudit(req.scope, {
      correlationId: `oauth_tok_${Date.now()}`,
      grantId: grant.id,
      ownerUserId: authCode.user_id,
      clientId: authCode.client_id,
      toolName: "oauth.token.authorization_code",
      actionKind: "auth",
      decision: "allowed",
      resultSummary: `Token emitido para ${allowedStoreIds.length} loja(s).`,
      clientIp: req.ip,
    })

    dispatchOAuthCompletionEvent(req.scope, {
      event: "mcp.oauth.token_issued",
      clientId: authCode.client_id,
      clientName: clients[0]?.client_name ?? undefined,
      grantId: grant.id,
      userId: authCode.user_id,
      scopes,
      allowedStoreCount: allowedStoreIds.length,
      issuer: urls.issuer,
      resource: urls.mcpResourceUrl,
    })

    return res.status(200).json({
      access_token: accessToken,
      token_type: "Bearer",
      expires_in: MCP_ACCESS_TOKEN_TTL_SECONDS,
      refresh_token: rawRefresh,
      scope: scopes.join(" "),
    })
  }

  if (grantType === "refresh_token") {
    const parsed = RefreshGrantSchema.safeParse(body)
    if (!parsed.success) {
      return sendOAuthError(
        req,
        res,
        400,
        "invalid_request",
        "Parametros de refresh invalidos.",
        "refresh_schema_invalid",
        grantType
      )
    }

    const oldHash = hashSha256(parsed.data.refresh_token)
    const grants = await mcpService.listMcpClientGrants(
      { refresh_token_hash: oldHash, grant_type: "oauth" },
      { take: 1 }
    )
    const grant = grants[0]
    if (!grant) {
      return sendOAuthError(
        req,
        res,
        400,
        "invalid_grant",
        "Refresh token invalido ou ja rodado.",
        "refresh_not_found",
        grantType
      )
    }
    if (grant.revoked_at) {
      return sendOAuthError(
        req,
        res,
        400,
        "invalid_grant",
        "Sessao OAuth revogada.",
        "refresh_revoked",
        grantType
      )
    }
    if (grant.expires_at && new Date(grant.expires_at) <= new Date()) {
      return sendOAuthError(
        req,
        res,
        400,
        "invalid_grant",
        "Refresh token expirado.",
        "refresh_expired",
        grantType
      )
    }
    if (parsed.data.client_id && parsed.data.client_id !== grant.client_id) {
      await updateMcpClientGrantWorkflow(req.scope).run({
        input: {
          id: grant.id,
          revoked_at: new Date(),
          revoke_reason: "refresh_client_mismatch",
        },
      })
      return sendOAuthError(
        req,
        res,
        400,
        "invalid_grant",
        "Cliente invalido para este refresh token.",
        "refresh_client_mismatch",
        grantType
      )
    }

    const clients = await mcpService.listMcpOauthClients(
      { client_id: grant.client_id },
      { take: 1 }
    )
    if (clients[0]?.is_blocked) {
      await updateMcpClientGrantWorkflow(req.scope).run({
        input: {
          id: grant.id,
          revoked_at: new Date(),
          revoke_reason: "client_blocked",
        },
      })
      return sendOAuthError(
        req,
        res,
        403,
        "invalid_client",
        "Cliente OAuth bloqueado pelo administrador.",
        "client_blocked",
        grantType
      )
    }

    const requestedResource = parsed.data.resource?.replace(/\/+$/, "")
    if (requestedResource && requestedResource !== urls.mcpResourceUrl) {
      return sendOAuthError(
        req,
        res,
        400,
        "invalid_target",
        "Parametro resource invalido.",
        "refresh_resource_mismatch",
        grantType
      )
    }

    const newRawRefresh = generateOpaqueToken("msmcp_rt_", 32)
    const newRefreshHash = hashSha256(newRawRefresh)
    const newExpiresAt = new Date(Date.now() + MCP_REFRESH_TOKEN_TTL_SECONDS * 1000)

    await updateMcpClientGrantWorkflow(req.scope).run({
      input: {
        id: grant.id,
        refresh_token_hash: newRefreshHash,
        expires_at: newExpiresAt,
        last_used_at: new Date(),
      },
    })

    const scopes = normalizeStringArray(grant.scopes) as McpScope[]
    const accessToken = await signMcpAccessToken({
      userId: grant.owner_user_id,
      clientId: grant.client_id,
      grantId: grant.id,
      scopes,
      issuer: urls.issuer,
      audience: urls.mcpResourceUrl,
      ttlSeconds: MCP_ACCESS_TOKEN_TTL_SECONDS,
    })

    return res.status(200).json({
      access_token: accessToken,
      token_type: "Bearer",
      expires_in: MCP_ACCESS_TOKEN_TTL_SECONDS,
      refresh_token: newRawRefresh,
      scope: scopes.join(" "),
    })
  }

  return sendOAuthError(
    req,
    res,
    400,
    "unsupported_grant_type",
    "Use authorization_code ou refresh_token.",
    "unsupported_grant_type",
    grantType
  )
}
