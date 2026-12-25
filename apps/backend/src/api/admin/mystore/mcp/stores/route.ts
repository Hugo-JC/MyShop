import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { isMcpBearerRequest } from "../../../../../lib/mcp/auth"
import {
  getMcpPublicUrls,
  MCP_DEFAULT_ALLOWED_DOMAINS,
  MCP_DOMAIN_LABELS_PT,
  MCP_DOMAINS,
  normalizeStringArray,
  readDefaultMaxBulkItems,
} from "../../../../../lib/mcp/constants"
import { MCP_MODULE } from "../../../../../modules/mcp"
import McpModuleService from "../../../../../modules/mcp/service"
import { MYSHOP_MODULE } from "../../../../../modules/myshop"
import MyshopModuleService from "../../../../../modules/myshop/service"
import { getAdminActorId } from "../../../../../lib/store-ownership"

export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  if (isMcpBearerRequest(req)) {
    return res.status(403).json({
      type: "forbidden",
      message: "Tokens MCP nao podem aceder as configuracoes Admin de autorizacao.",
    })
  }

  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const mcpService = req.scope.resolve<McpModuleService>(MCP_MODULE)
  const [stores, auths] = await Promise.all([
    myshopService.listMyshopStores(
    { owner_user_id: getAdminActorId(req) ?? "__no_owner__" }, { take: 200, order: { name: "ASC" } }),
    mcpService.listMcpStoreAuthorizations({}, { take: 200 }),
  ])

  const authByStore = new Map(auths.map((a) => [a.store_id, a]))
  const urls = getMcpPublicUrls()

  return res.status(200).json({
    mcp_url: urls.mcpResourceUrl,
    oauth_issuer: urls.issuer,
    available_domains: MCP_DOMAINS.map((key) => ({
      key,
      label: MCP_DOMAIN_LABELS_PT[key],
    })),
    stores: stores.map((store) => {
      const auth = authByStore.get(store.id)
      const allowedDomains = auth
        ? normalizeStringArray(auth.allowed_domains)
        : MCP_DEFAULT_ALLOWED_DOMAINS
      return {
        id: store.id,
        name: store.name,
        slug: store.slug,
        status: store.status,
        primary_domain: store.primary_domain,
        default_country_code: store.default_country_code,
        authorization: {
          enabled: auth?.enabled ?? false,
          access_mode: auth?.access_mode ?? "disabled",
          allowed_domains:
            allowedDomains.length > 0 ? allowedDomains : MCP_DEFAULT_ALLOWED_DOMAINS,
          max_bulk_items: auth?.max_bulk_items ?? readDefaultMaxBulkItems(),
          max_discount_percent_auto: auth?.max_discount_percent_auto ?? 20,
          require_approval_for_publish:
            auth?.require_approval_for_publish ?? true,
          require_approval_for_delete:
            auth?.require_approval_for_delete ?? true,
          require_approval_for_finance:
            auth?.require_approval_for_finance ?? true,
          updated_by: auth?.updated_by ?? null,
          updated_at: auth?.updated_at ?? null,
        },
      }
    }),
  })
}
