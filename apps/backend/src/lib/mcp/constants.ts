import { getBackendEnv } from "../env"

export const MCP_PAT_PREFIX = "msmcp_live_"
export const MCP_ACCESS_TOKEN_TTL_SECONDS = 15 * 60
export const MCP_REFRESH_TOKEN_TTL_SECONDS = 30 * 24 * 60 * 60
export const MCP_AUTH_CODE_TTL_SECONDS = 60
export const MCP_MAX_NOTIFICATIONS_PER_HOUR = 10
export const MCP_RATE_LIMIT_WINDOW_MS = 60_000
export const MCP_RATE_LIMIT_MAX_PER_MIN = 60

export const MCP_DOMAINS = [
  "stores",
  "catalog",
  "inventory",
  "orders",
  "customers",
  "discounts",
  "themes",
  "media",
  "notifications",
  "finance",
] as const

export type McpDomain = (typeof MCP_DOMAINS)[number]

export const MCP_DEFAULT_ALLOWED_DOMAINS: McpDomain[] = [
  "stores",
  "catalog",
  "inventory",
  "orders",
  "customers",
  "discounts",
  "themes",
  "media",
  "notifications",
]

export const MCP_DOMAIN_LABELS_PT: Record<McpDomain, string> = {
  stores: "Lojas e Perfil",
  catalog: "Catalogo e Colecoes",
  inventory: "Inventario e Precos",
  orders: "Encomendas e Expedicao",
  customers: "Clientes",
  discounts: "Descontos e Promocoes",
  themes: "Temas (rascunho)",
  media: "Media (PNG/JPG/WebP)",
  notifications: "Notificacoes",
  finance: "Financeiro (so com aprovacao)",
}

export const MCP_SCOPES = [
  "mcp:read",
  "stores:read",
  "stores:write",
  "catalog:read",
  "catalog:write",
  "inventory:write",
  "orders:read",
  "orders:write",
  "customers:read",
  "discounts:write",
  "themes:read",
  "themes:draft",
  "themes:publish",
  "media:write",
  "finance:approve",
  "notifications:send",
] as const

export type McpScope = (typeof MCP_SCOPES)[number]

export const MCP_DEFAULT_REQUESTED_SCOPES: McpScope[] = [
  "mcp:read",
  "stores:read",
  "catalog:read",
  "catalog:write",
]

export const MCP_SCOPE_LABELS_PT: Record<McpScope, string> = {
  "mcp:read": "Consultar contexto da conta e pedidos pendentes",
  "stores:read": "Listar lojas autorizadas e alternar loja ativa",
  "stores:write": "Editar perfil da loja (dominio/estado exige aprovacao)",
  "catalog:read": "Consultar produtos, colecoes, categorias e stock",
  "catalog:write": "Criar e editar produtos (exclusoes exigem aprovacao)",
  "inventory:write": "Ajustar quantidades em stock",
  "orders:read": "Consultar encomendas da loja ativa",
  "orders:write": "Adicionar notas, preparar e expedir encomendas",
  "customers:read": "Consultar clientes com encomendas nesta loja",
  "discounts:write": "Criar/editar promocoes (acima do teto exige aprovacao)",
  "themes:read": "Ler tema publicado, rascunho e validar contraste WCAG AA",
  "themes:draft": "Editar rascunhos de tema (nunca publica automaticamente)",
  "themes:publish": "Propor publicacao ou reversao de tema (exige aprovacao)",
  "media:write": "Enviar imagens PNG, JPG ou WebP (SVG bloqueado)",
  "finance:approve": "Propor capturas ou reembolsos (exige aprovacao)",
  "notifications:send": "Enviar notificacoes de encomenda (limite por hora)",
}

export const MCP_ERROR_CODES = {
  AUTH_REQUIRED: "AUTH_REQUIRED",
  INVALID_TOKEN: "INVALID_TOKEN",
  GRANT_REVOKED: "GRANT_REVOKED",
  STORE_CONTEXT_REQUIRED: "STORE_CONTEXT_REQUIRED",
  STORE_MCP_DISABLED: "STORE_MCP_DISABLED",
  STORE_READ_ONLY: "STORE_READ_ONLY",
  CROSS_TENANT_FORBIDDEN: "CROSS_TENANT_FORBIDDEN",
  SCOPE_DENIED: "SCOPE_DENIED",
  DOMAIN_DISABLED: "DOMAIN_DISABLED",
  APPROVAL_REQUIRED: "APPROVAL_REQUIRED",
  POLICY_BLOCKED: "POLICY_BLOCKED",
  THEME_VALIDATION_FAILED: "THEME_VALIDATION_FAILED",
  NOT_SUPPORTED_BY_PROVIDER: "NOT_SUPPORTED_BY_PROVIDER",
  RATE_LIMITED: "RATE_LIMITED",
  CONFLICT_REVISION: "CONFLICT_REVISION",
  NOT_FOUND: "NOT_FOUND",
  VALIDATION_ERROR: "VALIDATION_ERROR",
  INTERNAL_ERROR: "INTERNAL_ERROR",
} as const

export type McpErrorCode = (typeof MCP_ERROR_CODES)[keyof typeof MCP_ERROR_CODES]

export type McpRiskCategory =
  | "delete"
  | "finance"
  | "theme_publish"
  | "discount_high"
  | "bulk_mutation"
  | "store_admin"

export const MCP_RISK_LABELS_PT: Record<McpRiskCategory, string> = {
  delete: "Exclusao",
  finance: "Financeiro",
  theme_publish: "Publicar Tema",
  discount_high: "Desconto Alto",
  bulk_mutation: "Lote Grande",
  store_admin: "Alteracao de Loja",
}

export function normalizeMcpIssuerUrl(
  rawIssuer: string | undefined,
  fallbackIssuer = "http://localhost:9000"
): string {
  const candidate = (rawIssuer || fallbackIssuer).trim().replace(/\/+$/, "")
  try {
    const parsed = new URL(candidate)
    const trimmedPath = parsed.pathname.replace(/\/+$/, "")
    if (trimmedPath === "/mcp") {
      parsed.pathname = ""
      parsed.search = ""
      parsed.hash = ""
      return parsed.toString().replace(/\/+$/, "")
    }
    parsed.search = ""
    parsed.hash = ""
    return parsed.toString().replace(/\/+$/, "")
  } catch {
    return fallbackIssuer.replace(/\/+$/, "")
  }
}

export function normalizeMcpResourceUrl(
  rawPublicUrl: string | undefined,
  baseIssuer: string
): string {
  const cleanIssuer = baseIssuer.replace(/\/+$/, "")
  const candidate = (rawPublicUrl || `${cleanIssuer}/mcp`).trim().replace(/\/+$/, "")
  try {
    const parsedCandidate = new URL(candidate)
    const parsedIssuer = new URL(cleanIssuer)
    if (
      parsedCandidate.origin === parsedIssuer.origin &&
      (parsedCandidate.pathname === "" || parsedCandidate.pathname === "/")
    ) {
      return `${cleanIssuer}/mcp`
    }
  } catch {
    return `${cleanIssuer}/mcp`
  }
  return candidate
}

export function getMcpPublicUrls() {
  const env = getBackendEnv()
  const baseIssuer = normalizeMcpIssuerUrl(
    env.MCP_OAUTH_ISSUER || env.MEDUSA_BACKEND_URL,
    "http://localhost:9000"
  )
  const mcpResourceUrl = normalizeMcpResourceUrl(env.MCP_PUBLIC_URL, baseIssuer)

  return {
    issuer: baseIssuer,
    mcpResourceUrl,
    protectedResourceMetadataUrl: `${baseIssuer}/.well-known/oauth-protected-resource`,
    authorizationServerMetadataUrl: `${baseIssuer}/.well-known/oauth-authorization-server`,
    authorizationEndpoint: `${baseIssuer}/oauth/authorize`,
    tokenEndpoint: `${baseIssuer}/oauth/token`,
    revocationEndpoint: `${baseIssuer}/oauth/revoke`,
    registrationEndpoint: `${baseIssuer}/oauth/register`,
    jwksUri: `${baseIssuer}/.well-known/jwks.json`,
    consentUiUrl: `${baseIssuer}/app/mcp-consent`,
  }
}

export function normalizeStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return []
  }
  return Array.from(
    new Set(
      value
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim())
        .filter(Boolean)
    )
  )
}

export function parseScopeString(raw?: string | null): McpScope[] {
  if (!raw || !raw.trim()) {
    return [...MCP_DEFAULT_REQUESTED_SCOPES]
  }
  const allowed = new Set<string>(MCP_SCOPES)
  const parts = raw
    .split(/\s+/)
    .map((p) => p.trim())
    .filter((p) => allowed.has(p)) as McpScope[]
  return parts.length > 0 ? Array.from(new Set(parts)) : ["mcp:read"]
}

export function selectMcpScopes(
  requestedScopes: McpScope[],
  selectedScopes?: McpScope[]
): McpScope[] | null {
  const requested = new Set(requestedScopes)
  const selected = Array.from(new Set(selectedScopes ?? requestedScopes))
  if (selected.length === 0 || selected.some((scope) => !requested.has(scope))) {
    return null
  }
  return selected
}

export function readApprovalTtlSeconds(): number {
  return getBackendEnv().MCP_APPROVAL_TTL_SECONDS
}

export function readDefaultMaxBulkItems(): number {
  return getBackendEnv().MCP_MAX_BULK_ITEMS
}
