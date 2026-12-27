import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import { recordMcpAudit } from "../../../../../../lib/mcp/audit"
import { isMcpBearerRequest } from "../../../../../../lib/mcp/auth"
import {
  getMcpPublicUrls,
  MCP_AUTH_CODE_TTL_SECONDS,
  MCP_SCOPES,
  MCP_SCOPE_LABELS_PT,
  type McpScope,
  parseScopeString,
  selectMcpScopes,
} from "../../../../../../lib/mcp/constants"
import { generateOpaqueToken, hashSha256 } from "../../../../../../lib/mcp/crypto"
import { isRedirectUriAuthorized, isValidRedirectUri } from "../../../../../../lib/mcp/cimd"
import {
  clearOAuthTxCookie,
  readOAuthTxCookie,
} from "../../../../../../lib/mcp/oauth-tx"
import { dispatchOAuthCompletionEvent } from "../../../../../../lib/mcp/oauth-webhook"
import { resolveOAuthClient } from "../../../../../../lib/mcp/oauth-clients"
import { MCP_MODULE } from "../../../../../../modules/mcp"
import McpModuleService from "../../../../../../modules/mcp/service"
import { createMcpOauthAuthCodeWorkflow } from "../../../../../../workflows/mcp-mutations"
import { MYSHOP_MODULE } from "../../../../../../modules/myshop"
import MyshopModuleService from "../../../../../../modules/myshop/service"
import { getAdminActorId } from "../../../../../../lib/store-ownership"

const ConsentQuerySchema = z.object({
  client_id: z.string().trim().min(1).max(300),
  redirect_uri: z.string().trim().min(1).max(500),
  code_challenge: z.string().trim().min(43).max(128),
  code_challenge_method: z.literal("S256"),
  state: z.string().trim().min(1).max(512).optional(),
  scope: z.string().trim().max(512).optional(),
  resource: z.string().trim().max(500).optional(),
})

const ConsentDecisionSchema = z.object({
  decision: z.enum(["approve", "deny"]),
  allowed_store_ids: z.array(z.string().trim().min(1)).default([]),
  allowed_scopes: z.array(z.enum(MCP_SCOPES)).min(1).optional(),
  client_id: z.string().trim().min(1).max(300).optional(),
  redirect_uri: z.string().trim().min(1).max(500).optional(),
  code_challenge: z.string().trim().min(43).max(128).optional(),
  code_challenge_method: z.literal("S256").optional(),
  state: z.string().trim().min(1).max(512).optional(),
  scope: z.string().trim().max(512).optional(),
  resource: z.string().trim().max(500).optional(),
})

function buildRedirectUrl(baseUri: string, params: Record<string, string | undefined>) {
  const url = new URL(baseUri)
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined) {
      url.searchParams.set(k, v)
    }
  }
  return url.toString()
}

function resolveConsentParams(
  req: AuthenticatedMedusaRequest,
  candidate: Record<string, unknown>
) {
  const direct = ConsentQuerySchema.safeParse(candidate)
  if (direct.success) {
    return direct.data
  }
  const fromCookie = readOAuthTxCookie(req)
  if (!fromCookie) {
    return null
  }
  return {
    client_id: fromCookie.client_id,
    redirect_uri: fromCookie.redirect_uri,
    code_challenge: fromCookie.code_challenge,
    code_challenge_method: fromCookie.code_challenge_method,
    state: fromCookie.state,
    scope: fromCookie.scope,
    resource: fromCookie.resource,
  }
}

export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  res.setHeader("Cache-Control", "no-store")
  res.setHeader("Pragma", "no-cache")

  if (isMcpBearerRequest(req)) {
    return res.status(403).json({
      type: "forbidden",
      message: "Tokens MCP nao podem aceder ao ecra de consentimento OAuth.",
    })
  }

  const actorId = getAdminActorId(req)
  if (!actorId) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Sessao invalida.")
  }
  const oauthParams = resolveConsentParams(
    req,
    (req.query || {}) as Record<string, unknown>
  )
  if (!oauthParams) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Parametros OAuth de consentimento em falta ou expirados. Inicie novamente a ligacao no cliente MCP."
    )
  }

  const urls = getMcpPublicUrls()
  const requestedResource = oauthParams.resource?.replace(/\/+$/, "")
  if (requestedResource && requestedResource !== urls.mcpResourceUrl) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `O parametro resource deve ser ${urls.mcpResourceUrl}.`
    )
  }

  if (!isValidRedirectUri(oauthParams.redirect_uri)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "redirect_uri invalido ou inseguro."
    )
  }

  const client = await resolveOAuthClient(req.scope, oauthParams.client_id)
  if (!client || client.is_blocked) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Cliente OAuth nao registado ou bloqueado."
    )
  }

  if (!isRedirectUriAuthorized(oauthParams.redirect_uri, client.redirect_uris)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "redirect_uri nao autorizado para este cliente."
    )
  }

  const scopes = parseScopeString(oauthParams.scope)
  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const mcpService = req.scope.resolve<McpModuleService>(MCP_MODULE)

  const [stores, auths] = await Promise.all([
    myshopService.listMyshopStores(
      { owner_user_id: actorId },
      { take: 200, order: { name: "ASC" } }
    ),
    mcpService.listMcpStoreAuthorizations({ enabled: true }, { take: 200 }),
  ])

  const enabledMap = new Map(auths.map((a) => [a.store_id, a]))
  const authorizedStores = stores
    .filter((s) => enabledMap.has(s.id) && enabledMap.get(s.id)?.access_mode !== "disabled")
    .map((s) => ({
      id: s.id,
      name: s.name,
      slug: s.slug,
      status: s.status,
      access_mode: enabledMap.get(s.id)?.access_mode ?? "full",
    }))

  return res.status(200).json({
    oauth_params: {
      client_id: oauthParams.client_id,
      redirect_uri: oauthParams.redirect_uri,
      code_challenge: oauthParams.code_challenge,
      code_challenge_method: "S256" as const,
      state: oauthParams.state,
      scope: oauthParams.scope,
      resource: urls.mcpResourceUrl,
    },
    client: {
      client_id: client.client_id,
      client_name: client.client_name,
      registration_type: client.registration_type,
      logo_uri: client.logo_uri,
      client_uri: client.client_uri,
    },
    resource: urls.mcpResourceUrl,
    scopes: scopes.map((scope: McpScope) => ({
      key: scope,
      label: MCP_SCOPE_LABELS_PT[scope],
    })),
    stores: authorizedStores,
  })
}

export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  res.setHeader("Cache-Control", "no-store")
  res.setHeader("Pragma", "no-cache")

  if (isMcpBearerRequest(req)) {
    return res.status(403).json({
      type: "forbidden",
      message: "Tokens MCP nao podem aprovar consentimentos OAuth.",
    })
  }

  const actorId = getAdminActorId(req)
  if (!actorId) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Sessao invalida.")
  }
  const decisionParsed = ConsentDecisionSchema.safeParse(req.body)
  if (!decisionParsed.success) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      decisionParsed.error.issues.map((i) => i.message).join("; ")
    )
  }

  const oauthParams = resolveConsentParams(req, decisionParsed.data)
  if (!oauthParams) {
    clearOAuthTxCookie(req, res)
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Pedido OAuth expirado ou em falta. Inicie novamente a ligacao no cliente MCP."
    )
  }

  const urls = getMcpPublicUrls()
  const requestedResource = oauthParams.resource?.replace(/\/+$/, "")
  if (requestedResource && requestedResource !== urls.mcpResourceUrl) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `O parametro resource deve ser ${urls.mcpResourceUrl}.`
    )
  }

  if (!isValidRedirectUri(oauthParams.redirect_uri)) {
    clearOAuthTxCookie(req, res)
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "redirect_uri invalido ou inseguro."
    )
  }

  const client = await resolveOAuthClient(req.scope, oauthParams.client_id)
  if (!client || client.is_blocked) {
    clearOAuthTxCookie(req, res)
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Cliente OAuth nao registado ou bloqueado."
    )
  }

  if (!isRedirectUriAuthorized(oauthParams.redirect_uri, client.redirect_uris)) {
    clearOAuthTxCookie(req, res)
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "redirect_uri nao autorizado para este cliente."
    )
  }

  if (decisionParsed.data.decision === "deny") {
    clearOAuthTxCookie(req, res)
    await recordMcpAudit(req.scope, {
      correlationId: `oauth_deny_${Date.now()}`,
      ownerUserId: actorId,
      clientId: client.client_id,
      toolName: "oauth.consent.deny",
      actionKind: "auth",
      decision: "blocked_policy",
      resultSummary: `Consentimento OAuth recusado para ${client.client_name}.`,
    })

    dispatchOAuthCompletionEvent(req.scope, {
      event: "mcp.oauth.consent_denied",
      clientId: client.client_id,
      clientName: client.client_name,
      userId: actorId,
      scopes: parseScopeString(oauthParams.scope),
      allowedStoreCount: 0,
      issuer: urls.issuer,
      resource: urls.mcpResourceUrl,
    })

    return res.status(200).json({
      client_name: client.client_name,
      redirect_to: buildRedirectUrl(oauthParams.redirect_uri, {
        error: "access_denied",
        error_description: "O lojista recusou a autorizacao MCP.",
        state: oauthParams.state,
      }),
    })
  }

  const uniqueRequestedStoreIds = Array.from(
    new Set(decisionParsed.data.allowed_store_ids)
  )
  if (uniqueRequestedStoreIds.length === 0) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Selecione pelo menos uma loja autorizada para ligar ao agente de IA."
    )
  }

  const mcpService = req.scope.resolve<McpModuleService>(MCP_MODULE)
  const enabledAuths = await mcpService.listMcpStoreAuthorizations(
    { enabled: true },
    { take: 200 }
  )
  const enabledSet = new Set(
    enabledAuths.filter((a) => a.access_mode !== "disabled").map((a) => a.store_id)
  )

  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const ownedStores = await myshopService.listMyshopStores(
    { owner_user_id: actorId },
    { select: ["id"], take: 10_000 }
  )
  const ownedStoreIds = new Set(ownedStores.map((store) => store.id))
  const invalidStore = uniqueRequestedStoreIds.find(
    (id) => !ownedStoreIds.has(id) || !enabledSet.has(id)
  )
  if (invalidStore) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Uma ou mais lojas selecionadas nao estao ativadas em Autorizacoes MCP."
    )
  }

  const requestedScopes = parseScopeString(oauthParams.scope)
  const scopes = selectMcpScopes(
    requestedScopes,
    decisionParsed.data.allowed_scopes
  )
  if (!scopes) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Selecione pelo menos uma permissao pedida pelo cliente. O MyShop nao pode conceder escopos que o cliente nao solicitou."
    )
  }
  const rawCode = generateOpaqueToken("mcac_", 32)
  const codeHash = hashSha256(rawCode)
  const expiresAt = new Date(Date.now() + MCP_AUTH_CODE_TTL_SECONDS * 1000)

  await createMcpOauthAuthCodeWorkflow(req.scope).run({
    input: {
      code_hash: codeHash,
      client_id: client.client_id,
      user_id: actorId,
      redirect_uri: oauthParams.redirect_uri,
      code_challenge: oauthParams.code_challenge,
      resource: urls.mcpResourceUrl,
      scopes: scopes as unknown as Record<string, unknown>,
      allowed_store_ids: uniqueRequestedStoreIds as unknown as Record<string, unknown>,
      expires_at: expiresAt,
      consumed_at: null,
    },
  })

  clearOAuthTxCookie(req, res)

  await recordMcpAudit(req.scope, {
    correlationId: `oauth_approve_${Date.now()}`,
    ownerUserId: actorId,
    clientId: client.client_id,
    toolName: "oauth.consent.approve",
    actionKind: "auth",
    decision: "allowed",
    args: {
      scopes,
      stores_count: uniqueRequestedStoreIds.length,
    },
    resultSummary: `Codigo OAuth emitido para ${client.client_name} (${uniqueRequestedStoreIds.length} loja(s)).`,
  })

  dispatchOAuthCompletionEvent(req.scope, {
    event: "mcp.oauth.consent_approved",
    clientId: client.client_id,
    clientName: client.client_name,
    userId: actorId,
    scopes,
    allowedStoreCount: uniqueRequestedStoreIds.length,
    issuer: urls.issuer,
    resource: urls.mcpResourceUrl,
  })

  return res.status(200).json({
    client_name: client.client_name,
    redirect_to: buildRedirectUrl(oauthParams.redirect_uri, {
      code: rawCode,
      state: oauthParams.state,
    }),
  })
}
