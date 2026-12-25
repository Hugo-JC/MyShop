import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { isMcpBearerRequest } from "../../../../../lib/mcp/auth"
import {
  MCP_RISK_LABELS_PT,
  type McpRiskCategory,
} from "../../../../../lib/mcp/constants"
import { MCP_MODULE } from "../../../../../modules/mcp"
import McpModuleService from "../../../../../modules/mcp/service"
import { MYSHOP_MODULE } from "../../../../../modules/myshop"
import MyshopModuleService from "../../../../../modules/myshop/service"
import { getAdminActorId } from "../../../../../lib/store-ownership"

const ALLOWED_STATUSES = new Set([
  "pending",
  "approved",
  "executed",
  "rejected",
  "expired",
  "failed",
])

export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  if (isMcpBearerRequest(req)) {
    return res.status(403).json({
      type: "forbidden",
      message: "Tokens MCP nao podem listar aprovacoes Admin.",
    })
  }

  const rawStatus =
    typeof req.query.status === "string" ? req.query.status.trim() : ""
  const rawStoreId =
    typeof req.query.store_id === "string" ? req.query.store_id.trim() : ""
  const rawLimit = Number(req.query.limit ?? 50)
  const take =
    Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(Math.floor(rawLimit), 100) : 50

  const filters: Record<string, unknown> = {}
  if (rawStatus && ALLOWED_STATUSES.has(rawStatus)) {
    filters.status = rawStatus
  }
  if (rawStoreId) {
    filters.store_id = rawStoreId
  }

  const mcpService = req.scope.resolve<McpModuleService>(MCP_MODULE)
  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)

  const [actions, stores] = await Promise.all([
    mcpService.listMcpPendingActions(filters, {
      take,
      order: { created_at: "DESC" },
    }),
    myshopService.listMyshopStores(
    { owner_user_id: getAdminActorId(req) ?? "__no_owner__" }, { take: 200 }),
  ])

  const storeMap = new Map(stores.map((s) => [s.id, s]))
  const now = new Date()
  let pendingCount = 0

  const enriched = await Promise.all(
    actions.map(async (action) => {
      let effectiveStatus = action.status
      const isExpired = new Date(action.expires_at) <= now
      if (action.status === "pending" && isExpired) {
        effectiveStatus = "expired"
        await mcpService
          .updateMcpPendingActions({
            id: action.id,
            status: "expired",
          })
          .catch(() => undefined)
      }
      if (effectiveStatus === "pending") {
        pendingCount += 1
      }
      const store = action.store_id ? storeMap.get(action.store_id) : null
      const riskKey = action.risk_category as McpRiskCategory
      return {
        id: action.id,
        grant_id: action.grant_id,
        client_id: action.client_id,
        requested_by_user_id: action.requested_by_user_id,
        store: store
          ? { id: store.id, name: store.name, slug: store.slug }
          : null,
        tool_name: action.tool_name,
        risk_category: action.risk_category,
        risk_label: MCP_RISK_LABELS_PT[riskKey] ?? action.risk_category,
        impact_summary: action.impact_summary,
        payload_json: action.payload_json,
        status: effectiveStatus,
        expires_at: action.expires_at,
        decided_by_user_id: action.decided_by_user_id,
        decided_at: action.decided_at,
        execution_result_json: action.execution_result_json,
        created_at: action.created_at,
      }
    })
  )

  return res.status(200).json({
    pending_count: pendingCount,
    actions: enriched,
  })
}
