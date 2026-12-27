import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import { recordMcpAudit } from "../../../../../../lib/mcp/audit"
import { isMcpBearerRequest } from "../../../../../../lib/mcp/auth"
import {
  MCP_DEFAULT_ALLOWED_DOMAINS,
  MCP_DOMAINS,
} from "../../../../../../lib/mcp/constants"
import { MCP_MODULE } from "../../../../../../modules/mcp"
import McpModuleService from "../../../../../../modules/mcp/service"
import { MYSHOP_MODULE } from "../../../../../../modules/myshop"
import MyshopModuleService from "../../../../../../modules/myshop/service"
import {
  upsertMcpStoreAuthorizationWorkflow,
  updateMcpClientGrantWorkflow,
} from "../../../../../../workflows/mcp-mutations"

const UpdateStoreMcpSchema = z.object({
  enabled: z.boolean(),
  access_mode: z.enum(["full", "read_only", "disabled"]).optional(),
  allowed_domains: z.array(z.enum(MCP_DOMAINS)).optional(),
  max_bulk_items: z.number().int().min(1).max(200).optional(),
  max_discount_percent_auto: z.number().int().min(0).max(100).optional(),
  require_approval_for_publish: z.boolean().optional(),
  require_approval_for_delete: z.boolean().optional(),
  require_approval_for_finance: z.boolean().optional(),
})

export async function PUT(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  if (isMcpBearerRequest(req)) {
    return res.status(403).json({
      type: "forbidden",
      message: "Tokens MCP nao podem alterar politicas de autorizacao.",
    })
  }

  const storeId = req.params.storeId
  const parsed = UpdateStoreMcpSchema.safeParse(req.body)
  if (!parsed.success) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      parsed.error.issues.map((i) => i.message).join("; ")
    )
  }

  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const store = await myshopService.retrieveMyshopStore(storeId).catch(() => null)
  if (!store) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Loja nao encontrada.")
  }

  const actorId = req.auth_context?.actor_id || "admin"
  const mcpService = req.scope.resolve<McpModuleService>(MCP_MODULE)
  const existingRows = await mcpService.listMcpStoreAuthorizations(
    { store_id: storeId },
    { take: 1 }
  )
  const existing = existingRows[0]
  const nextAccessMode = parsed.data.enabled
    ? parsed.data.access_mode === "disabled"
      ? "full"
      : parsed.data.access_mode || existing?.access_mode || "full"
    : "disabled"

  const payload = {
    enabled: parsed.data.enabled,
    access_mode: nextAccessMode as "full" | "read_only" | "disabled",
    allowed_domains: (parsed.data.allowed_domains ??
      (existing?.allowed_domains as unknown as string[] | undefined) ??
      MCP_DEFAULT_ALLOWED_DOMAINS) as unknown as Record<string, unknown>,
    max_bulk_items: parsed.data.max_bulk_items ?? existing?.max_bulk_items ?? 25,
    max_discount_percent_auto:
      parsed.data.max_discount_percent_auto ??
      existing?.max_discount_percent_auto ??
      20,
    require_approval_for_publish:
      parsed.data.require_approval_for_publish ??
      existing?.require_approval_for_publish ??
      true,
    require_approval_for_delete:
      parsed.data.require_approval_for_delete ??
      existing?.require_approval_for_delete ??
      true,
    require_approval_for_finance:
      parsed.data.require_approval_for_finance ??
      existing?.require_approval_for_finance ??
      true,
    updated_by: actorId,
  }

  const { result: saved } = await upsertMcpStoreAuthorizationWorkflow(req.scope).run({
    input: existing
      ? { existingId: existing.id, payload }
      : { existingId: null, payload: { store_id: storeId, ...payload } },
  })

  await recordMcpAudit(req.scope, {
    correlationId: `admin_mcp_store_${Date.now()}`,
    ownerUserId: actorId,
    storeId: store.id,
    storeSlug: store.slug,
    toolName: "admin.mcp_store_authorization.update",
    actionKind: "admin",
    decision: "allowed",
    args: parsed.data,
    resultSummary: `MCP ${saved.enabled ? "ativado" : "desativado"} (${saved.access_mode}).`,
  })

  return res.status(200).json({ ok: true, authorization: saved })
}

export async function DELETE(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  if (isMcpBearerRequest(req)) {
    return res.status(403).json({
      type: "forbidden",
      message: "Tokens MCP nao podem remover lojas do MCP.",
    })
  }

  const storeId = req.params.storeId
  const actorId = req.auth_context?.actor_id || "admin"
  const mcpService = req.scope.resolve<McpModuleService>(MCP_MODULE)
  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const store = await myshopService.retrieveMyshopStore(storeId).catch(() => null)

  const existingRows = await mcpService.listMcpStoreAuthorizations(
    { store_id: storeId },
    { take: 1 }
  )
  if (existingRows[0]) {
    await upsertMcpStoreAuthorizationWorkflow(req.scope).run({
      input: {
        existingId: existingRows[0].id,
        payload: {
          enabled: false,
          access_mode: "disabled",
          updated_by: actorId,
        },
      },
    })
  }

  // Clear active_store_id from any grant pointing at this removed store.
  const grants = await mcpService.listMcpClientGrants(
    { owner_user_id: actorId, active_store_id: storeId },
    { take: 200 }
  )
  for (const grant of grants) {
    await updateMcpClientGrantWorkflow(req.scope).run({
      input: {
        id: grant.id,
        active_store_id: null,
      },
    })
  }

  await recordMcpAudit(req.scope, {
    correlationId: `admin_mcp_rm_${Date.now()}`,
    ownerUserId: actorId,
    storeId,
    storeSlug: store?.slug ?? null,
    toolName: "admin.mcp_store_authorization.remove",
    actionKind: "admin",
    decision: "allowed",
    resultSummary: "Loja removida do MCP imediatamente (kill-switch).",
  })

  return res.status(200).json({ ok: true, store_id: storeId, enabled: false })
}
