import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import { recordMcpAudit } from "../../../../../lib/mcp/audit"
import { isMcpBearerRequest } from "../../../../../lib/mcp/auth"
import { MCP_SCOPES } from "../../../../../lib/mcp/constants"
import { generatePatToken } from "../../../../../lib/mcp/crypto"
import { MCP_MODULE } from "../../../../../modules/mcp"
import McpModuleService from "../../../../../modules/mcp/service"
import { getAdminActorId } from "../../../../../lib/store-ownership"
import { MYSHOP_MODULE } from "../../../../../modules/myshop"
import MyshopModuleService from "../../../../../modules/myshop/service"
import { createMcpClientGrantWorkflow } from "../../../../../workflows/mcp-mutations"

const CreatePatSchema = z.object({
  label: z.string().trim().min(2).max(80),
  expires_in_days: z.enum(["30", "90", "365"]).or(z.number().int().refine((n) => [30, 90, 365].includes(n))),
  allowed_store_mode: z.enum(["all_authorized", "selected"]).default("selected"),
  allowed_store_ids: z.array(z.string().trim().min(1)).default([]),
  scopes: z.array(z.enum(MCP_SCOPES)).min(1),
})

export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  if (isMcpBearerRequest(req)) {
    return res.status(403).json({
      type: "forbidden",
      message: "Tokens MCP nao podem gerar novas chaves.",
    })
  }

  const parsed = CreatePatSchema.safeParse(req.body)
  if (!parsed.success) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      parsed.error.issues.map((i) => i.message).join("; ")
    )
  }

  if (
    parsed.data.allowed_store_mode === "selected" &&
    parsed.data.allowed_store_ids.length === 0
  ) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Selecione pelo menos uma loja ou escolha 'todas as autorizadas'."
    )
  }

  const actorId = getAdminActorId(req)
  if (!actorId) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Sessao invalida.")
  }
  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const ownedStores = await myshopService.listMyshopStores(
    { owner_user_id: actorId },
    { select: ["id"], take: 10_000 }
  )
  const ownedStoreIds = new Set(ownedStores.map((store) => store.id))
  if (parsed.data.allowed_store_ids.some((id) => !ownedStoreIds.has(id))) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Uma ou mais lojas selecionadas nao pertencem a esta conta."
    )
  }
  const days = Number(parsed.data.expires_in_days)
  const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000)
  const token = generatePatToken()
  const mcpService = req.scope.resolve<McpModuleService>(MCP_MODULE)

  const { result: grant } = await createMcpClientGrantWorkflow(req.scope).run({
    input: {
      grant_type: "pat",
      owner_user_id: actorId,
      client_id: "pat-admin",
      label: parsed.data.label,
      token_prefix: token.prefix,
      token_hash: token.hash,
      refresh_token_hash: null,
      refresh_family_id: null,
      scopes: parsed.data.scopes as unknown as Record<string, unknown>,
      allowed_store_mode: parsed.data.allowed_store_mode,
      allowed_store_ids: parsed.data.allowed_store_ids as unknown as Record<string, unknown>,
      active_store_id:
        parsed.data.allowed_store_ids.length === 1
          ? parsed.data.allowed_store_ids[0]
          : null,
      expires_at: expiresAt,
      last_used_at: null,
      revoked_at: null,
      revoked_by: null,
      revoke_reason: null,
    },
  })

  await recordMcpAudit(req.scope, {
    correlationId: `admin_mcp_pat_${Date.now()}`,
    grantId: grant.id,
    ownerUserId: actorId,
    clientId: "pat-admin",
    toolName: "admin.mcp_pat.create",
    actionKind: "admin",
    decision: "allowed",
    args: {
      label: parsed.data.label,
      expires_in_days: days,
      allowed_store_mode: parsed.data.allowed_store_mode,
      scopes: parsed.data.scopes,
    },
    resultSummary: `Chave Bearer gerada (${token.prefix}...).`,
  })

  return res.status(201).json({
    ok: true,
    token: token.raw,
    token_prefix: token.prefix,
    grant: {
      id: grant.id,
      label: grant.label,
      scopes: parsed.data.scopes,
      allowed_store_mode: grant.allowed_store_mode,
      allowed_store_ids: parsed.data.allowed_store_ids,
      expires_at: grant.expires_at,
    },
  })
}
