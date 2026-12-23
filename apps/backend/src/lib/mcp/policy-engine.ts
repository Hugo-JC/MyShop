import { getRateLimitRedis } from "../security"
import type { AuthenticatedMcpPrincipal } from "./auth"
import {
  MCP_ERROR_CODES,
  MCP_MAX_NOTIFICATIONS_PER_HOUR,
  MCP_RATE_LIMIT_MAX_PER_MIN,
  MCP_RATE_LIMIT_WINDOW_MS,
  type McpDomain,
  type McpErrorCode,
  type McpRiskCategory,
  type McpScope,
} from "./constants"
import type { AuthorizedStoreInfo } from "./store-context"

const HARD_BLOCKED_TOOL_NAMES = new Set([
  "delete_store",
  "delete_myshop_store",
  "approve_pending_action",
  "reject_pending_action",
  "update_mcp_policy",
  "disable_mcp_guardrails",
  "execute_sql",
  "run_code",
  "manage_admin_users",
  "read_env_secrets",
])

export type PolicyDecision =
  | { decision: "allow" }
  | {
      decision: "require_approval"
      riskCategory: McpRiskCategory
      reason: string
    }
  | {
      decision: "block"
      code: McpErrorCode
      message: string
    }

export function evaluateMcpPolicy(input: {
  toolName: string
  principal: AuthenticatedMcpPrincipal
  store?: AuthorizedStoreInfo | null
  domain: McpDomain
  requiredScope: McpScope
  isWrite: boolean
  riskHint?: McpRiskCategory
  bulkCount?: number
  discountPercent?: number
  priceDropPercent?: number
  forceApproval?: boolean
}): PolicyDecision {
  if (HARD_BLOCKED_TOOL_NAMES.has(input.toolName)) {
    return {
      decision: "block",
      code: MCP_ERROR_CODES.POLICY_BLOCKED,
      message: `A ferramenta '${input.toolName}' esta permanentemente bloqueada por politica de seguranca.`,
    }
  }

  if (!input.principal.scopes.includes(input.requiredScope)) {
    return {
      decision: "block",
      code: MCP_ERROR_CODES.SCOPE_DENIED,
      message: `Esta ligacao MCP nao possui a permissao '${input.requiredScope}'. Revogue a ligacao antiga em Definicoes -> Autorizacoes MCP e volte a ligar o MyShop no cliente de IA para pedir as permissoes atualizadas. Os escopos de uma ligacao existente nao podem ser ampliados automaticamente.`,
    }
  }

  const store = input.store
  if (store) {
    if (!store.allowed_domains.includes(input.domain)) {
      return {
        decision: "block",
        code: MCP_ERROR_CODES.DOMAIN_DISABLED,
        message: `O dominio '${input.domain}' esta desativado para a loja '${store.slug}' em Autorizacoes MCP.`,
      }
    }

    if (input.isWrite && store.access_mode !== "full") {
      return {
        decision: "block",
        code: MCP_ERROR_CODES.STORE_READ_ONLY,
        message: `A loja '${store.slug}' esta em modo apenas leitura no MCP.`,
      }
    }

    if (input.forceApproval) {
      return {
        decision: "require_approval",
        riskCategory: input.riskHint || "store_admin",
        reason: "Esta operacao exige sempre confirmacao humana no painel Admin.",
      }
    }

    if (input.riskHint === "delete" && store.require_approval_for_delete) {
      return {
        decision: "require_approval",
        riskCategory: "delete",
        reason: "Exclusoes exigem confirmacao humana em Autorizacoes MCP.",
      }
    }

    if (input.riskHint === "finance" && store.require_approval_for_finance) {
      return {
        decision: "require_approval",
        riskCategory: "finance",
        reason: "Operacoes financeiras exigem confirmacao humana em Autorizacoes MCP.",
      }
    }

    if (input.riskHint === "theme_publish" && store.require_approval_for_publish) {
      return {
        decision: "require_approval",
        riskCategory: "theme_publish",
        reason: "Publicar ou reverter o tema ao vivo exige confirmacao humana.",
      }
    }

    if (
      typeof input.bulkCount === "number" &&
      input.bulkCount > store.max_bulk_items
    ) {
      return {
        decision: "require_approval",
        riskCategory: "bulk_mutation",
        reason: `O lote (${input.bulkCount} itens) excede o limite automatico da loja (${store.max_bulk_items}).`,
      }
    }

    if (
      typeof input.discountPercent === "number" &&
      input.discountPercent > store.max_discount_percent_auto
    ) {
      return {
        decision: "require_approval",
        riskCategory: "discount_high",
        reason: `O desconto (${input.discountPercent}%) excede o teto automatico da loja (${store.max_discount_percent_auto}%).`,
      }
    }

    if (
      typeof input.priceDropPercent === "number" &&
      input.priceDropPercent > 50
    ) {
      return {
        decision: "require_approval",
        riskCategory: "bulk_mutation",
        reason: `Reducao de preco superior a 50% (${input.priceDropPercent.toFixed(1)}%) exige confirmacao humana.`,
      }
    }
  } else if (input.forceApproval) {
    return {
      decision: "require_approval",
      riskCategory: input.riskHint || "store_admin",
      reason: "Esta operacao exige confirmacao humana no painel Admin.",
    }
  }

  return { decision: "allow" }
}

const memRateBuckets = new Map<string, { count: number; resetAt: number }>()

async function checkWindowLimit(
  key: string,
  max: number,
  windowMs: number
): Promise<{ ok: true } | { ok: false; retryAfterSeconds: number }> {
  const now = Date.now()
  const redis = getRateLimitRedis()
  if (redis) {
    try {
      const count = await redis.incr(key)
      let ttl = await redis.pttl(key)
      if (count === 1 || ttl < 0) {
        await redis.pexpire(key, windowMs)
        ttl = windowMs
      }
      if (count > max) {
        return {
          ok: false,
          retryAfterSeconds: Math.max(1, Math.ceil(ttl / 1000)),
        }
      }
      return { ok: true }
    } catch {
      // Fallback to memory bucket
    }
  }

  if (memRateBuckets.size > 5000) {
    for (const [k, b] of memRateBuckets.entries()) {
      if (b.resetAt <= now) memRateBuckets.delete(k)
    }
  }
  const existing = memRateBuckets.get(key)
  const bucket =
    existing && existing.resetAt > now
      ? { count: existing.count + 1, resetAt: existing.resetAt }
      : { count: 1, resetAt: now + windowMs }
  memRateBuckets.set(key, bucket)
  if (bucket.count > max) {
    return {
      ok: false,
      retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
    }
  }
  return { ok: true }
}

export function checkMcpRateLimit(input: {
  actorId: string
  clientId: string
  storeId?: string | null
}) {
  const key = `mcp:rl:${input.actorId}:${input.clientId}:${input.storeId || "global"}`
  return checkWindowLimit(key, MCP_RATE_LIMIT_MAX_PER_MIN, MCP_RATE_LIMIT_WINDOW_MS)
}

export function checkMcpNotificationRateLimit(storeId: string) {
  const key = `mcp:notif:${storeId}`
  return checkWindowLimit(key, MCP_MAX_NOTIFICATIONS_PER_HOUR, 60 * 60 * 1000)
}
