import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { MCP_MODULE } from "../../modules/mcp"
import McpModuleService from "../../modules/mcp/service"
import { MYSHOP_MODULE } from "../../modules/myshop"
import MyshopModuleService from "../../modules/myshop/service"
import type { AuthenticatedMcpPrincipal } from "./auth"
import {
  MCP_DEFAULT_ALLOWED_DOMAINS,
  MCP_ERROR_CODES,
  type McpDomain,
  type McpErrorCode,
  normalizeStringArray,
  readDefaultMaxBulkItems,
} from "./constants"

export type AuthorizedStoreInfo = {
  id: string
  name: string
  slug: string
  status: "active" | "suspended"
  primary_domain: string
  sales_channel_id: string | null
  default_country_code: string
  currency_code: string
  region_id: string | null
  access_mode: "full" | "read_only" | "disabled"
  allowed_domains: McpDomain[]
  max_bulk_items: number
  max_discount_percent_auto: number
  require_approval_for_publish: boolean
  require_approval_for_delete: boolean
  require_approval_for_finance: boolean
}

export async function listAuthorizedStoresForPrincipal(
  container: MedusaContainer,
  principal: AuthenticatedMcpPrincipal
): Promise<AuthorizedStoreInfo[]> {
  const mcpService = container.resolve<McpModuleService>(MCP_MODULE)
  const myshopService = container.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const authRows = await mcpService.listMcpStoreAuthorizations(
    { enabled: true },
    { take: 200 }
  )
  const enabledAuths = authRows.filter((a) => a.access_mode !== "disabled")
  if (enabledAuths.length === 0) {
    return []
  }

  const allowedByGrant =
    principal.allowedStoreMode === "all_authorized"
      ? null
      : new Set(principal.allowedStoreIds)

  const authMap = new Map<string, (typeof enabledAuths)[number]>()
  for (const row of enabledAuths) {
    if (!allowedByGrant || allowedByGrant.has(row.store_id)) {
      authMap.set(row.store_id, row)
    }
  }
  if (authMap.size === 0) {
    return []
  }

  const stores = await myshopService.listMyshopStores(
    { id: Array.from(authMap.keys()) },
    { take: 200, order: { name: "ASC" } }
  )
  if (stores.length === 0) {
    return []
  }

  const { data: regions } = await query
    .graph({
      entity: "region",
      fields: ["id", "currency_code", "countries.iso_2"],
      pagination: { take: 50 },
    })
    .catch(() => ({ data: [] as Array<Record<string, unknown>> }))

  const defaultRegionList = (regions ?? []) as Array<{
    id: string
    currency_code?: string
    countries?: Array<{ iso_2?: string }>
  }>

  const fallbackRegion =
    defaultRegionList.find((r) => r.currency_code?.toLowerCase() === "aoa") ||
    defaultRegionList[0] ||
    null

  return stores.map((store) => {
    const auth = authMap.get(store.id)!
    const country = (store.default_country_code || "ao").toLowerCase()
    const matchedRegion =
      defaultRegionList.find((r) =>
        (r.countries ?? []).some((c) => c.iso_2?.toLowerCase() === country)
      ) || fallbackRegion
    const rawDomains = normalizeStringArray(auth.allowed_domains)
    const allowedDomains =
      rawDomains.length > 0
        ? (rawDomains as McpDomain[])
        : MCP_DEFAULT_ALLOWED_DOMAINS

    return {
      id: store.id,
      name: store.name,
      slug: store.slug,
      status: store.status,
      primary_domain: store.primary_domain,
      sales_channel_id: store.sales_channel_id ?? null,
      default_country_code: country,
      currency_code: (matchedRegion?.currency_code || "aoa").toLowerCase(),
      region_id: matchedRegion?.id ?? null,
      access_mode: auth.access_mode,
      allowed_domains: allowedDomains,
      max_bulk_items:
        auth.max_bulk_items > 0 ? auth.max_bulk_items : readDefaultMaxBulkItems(),
      max_discount_percent_auto:
        auth.max_discount_percent_auto >= 0 ? auth.max_discount_percent_auto : 20,
      require_approval_for_publish: auth.require_approval_for_publish !== false,
      require_approval_for_delete: auth.require_approval_for_delete !== false,
      require_approval_for_finance: auth.require_approval_for_finance !== false,
    }
  })
}

export async function resolveMcpStoreContext(
  container: MedusaContainer,
  principal: AuthenticatedMcpPrincipal,
  requestedStoreSlug?: string | null
): Promise<
  | { ok: true; store: AuthorizedStoreInfo }
  | {
      ok: false
      code: McpErrorCode
      message: string
      availableStores?: Array<{ slug: string; name: string; access_mode: string }>
    }
> {
  const authorized = await listAuthorizedStoresForPrincipal(container, principal)
  const availableSummary = authorized.map((s) => ({
    slug: s.slug,
    name: s.name,
    access_mode: s.access_mode,
  }))

  const cleanSlug = requestedStoreSlug?.trim().toLowerCase()
  if (cleanSlug) {
    const matched = authorized.find(
      (s) => s.slug.toLowerCase() === cleanSlug || s.id === requestedStoreSlug?.trim()
    )
    if (!matched) {
      return {
        ok: false,
        code: MCP_ERROR_CODES.STORE_MCP_DISABLED,
        message: `A loja '${cleanSlug}' nao esta autorizada no MCP para esta ligacao ou foi desligada em Autorizacoes MCP.`,
        availableStores: availableSummary,
      }
    }
    return { ok: true, store: matched }
  }

  if (principal.activeStoreId) {
    const active = authorized.find((s) => s.id === principal.activeStoreId)
    if (active) {
      return { ok: true, store: active }
    }
    return {
      ok: false,
      code: MCP_ERROR_CODES.STORE_MCP_DISABLED,
      message:
        "A loja ativa anterior foi removida ou desligada do MCP. Escolha outra loja autorizada.",
      availableStores: availableSummary,
    }
  }

  if (authorized.length === 1) {
    return { ok: true, store: authorized[0] }
  }

  return {
    ok: false,
    code: MCP_ERROR_CODES.STORE_CONTEXT_REQUIRED,
    message:
      authorized.length === 0
        ? "Nenhuma loja esta ativa no MCP. Ative pelo menos uma loja em Definicoes -> Autorizacoes MCP."
        : "Indique qual loja deseja gerir (store_slug) ou use switch_active_store.",
    availableStores: availableSummary,
  }
}

export async function switchActiveStoreForGrant(
  container: MedusaContainer,
  principal: AuthenticatedMcpPrincipal,
  storeSlug: string
): Promise<
  | { ok: true; store: AuthorizedStoreInfo }
  | { ok: false; code: McpErrorCode; message: string; availableStores?: Array<{ slug: string; name: string; access_mode: string }> }
> {
  const resolved = await resolveMcpStoreContext(container, principal, storeSlug)
  if (!resolved.ok) {
    return resolved
  }
  const mcpService = container.resolve<McpModuleService>(MCP_MODULE)
  await mcpService.updateMcpClientGrants({
    id: principal.grantId,
    active_store_id: resolved.store.id,
  })
  principal.activeStoreId = resolved.store.id
  return resolved
}
