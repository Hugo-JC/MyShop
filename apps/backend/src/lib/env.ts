import { MedusaError } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import {
  getIntegrationsSummary,
  isCloudflareSaasConfiguredFromEnv,
  isMeilisearchConfiguredFromEnv,
  isRedisInfraConfiguredFromEnv,
  isResendConfiguredFromEnv,
  isSentryConfiguredFromEnv,
  isTigrisConfiguredFromEnv,
  isTriggerConfiguredFromEnv,
  isWhatsAppConfiguredFromEnv,
  resolveStorageConfig,
  type IntegrationsSummary,
  type ResolvedStorageConfig,
} from "./integrations-status"

const EnvSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  DATABASE_URL: z.string().trim().min(1).optional(),
  DIRECT_DATABASE_URL: z.string().trim().min(1).optional(),
  REDIS_URL: z.string().trim().optional(),
  EVENTS_REDIS_URL: z.string().trim().optional(),
  WE_REDIS_URL: z.string().trim().optional(),
  LOCKING_REDIS_URL: z.string().trim().optional(),
  REDIS_SUPPORTS_LUA: z.enum(["true", "false"]).default("false"),
  STORE_CORS: z
    .string()
    .trim()
    .default("http://localhost:3000,http://localhost:8000"),
  ADMIN_CORS: z
    .string()
    .trim()
    .default("http://localhost:9000,http://localhost:3000"),
  AUTH_CORS: z
    .string()
    .trim()
    .default("http://localhost:3000,http://localhost:8000,http://localhost:9000"),
  JWT_SECRET: z
    .string()
    .trim()
    .min(8)
    .default("mystore-dev-jwt-secret-change-me"),
  COOKIE_SECRET: z
    .string()
    .trim()
    .min(8)
    .default("mystore-dev-cookie-secret-change-me"),
  PREVIEW_SECRET: z
    .string()
    .trim()
    .min(8)
    .default("mystore-dev-preview-secret-change-me"),
  REVALIDATE_SECRET: z
    .string()
    .trim()
    .min(8)
    .default("mystore-dev-revalidate-secret-change-me"),
  MYSHOP_SSR_SECRET: z
    .string()
    .trim()
    .min(8)
    .default("mystore-dev-ssr-secret-change-me"),
  TRUSTED_HOSTS: z
    .string()
    .trim()
    .default(
      "localhost,127.0.0.1,myshop.ao,flagship-store.myshop.local,myshop.mystore.local,mystore.local"
    ),
  STOREFRONT_URL: z.string().trim().default("http://localhost:3000"),
  COOKIE_SAME_SITE: z.enum(["auto", "none", "lax"]).default("auto"),
  COOKIE_DOMAIN: z.string().trim().optional(),

  // Modo de checkout ativo (whatsapp enquanto o checkout simplificado não é ativado)
  CHECKOUT_MODE: z.enum(["whatsapp", "full"]).default("whatsapp"),
  WHATSAPP_DEFAULT_ORDER_PHONE: z.string().trim().optional(),
  WHATSAPP_ADMIN_ALERT_EMAIL: z.string().trim().optional(),

  // WhatsApp Business (Meta Cloud API — Canal principal Angola)
  WHATSAPP_ACCESS_TOKEN: z.string().trim().optional(),
  WHATSAPP_PHONE_NUMBER_ID: z.string().trim().optional(),
  WHATSAPP_API_VERSION: z.string().trim().default("20.0"),
  WHATSAPP_DEFAULT_TEMPLATE: z.string().trim().default("order_confirmation"),
  WHATSAPP_TEMPLATE_LANGUAGE: z.string().trim().default("pt_PT"),

  // Resend Email Transacional
  RESEND_API_KEY: z.string().trim().optional(),
  RESEND_FROM_EMAIL: z.string().trim().optional(),
  RESEND_FROM_NAME: z.string().trim().default("MyShop Angola"),

  // Armazenamento Único — Tigris Storage (S3-compatível, bucket privado por padrão)
  TIGRIS_ENDPOINT: z.string().trim().default("https://t3.storage.dev"),
  TIGRIS_REGION: z.string().trim().default("auto"),
  TIGRIS_BUCKET: z.string().trim().optional(),
  TIGRIS_BUCKET_VISIBILITY: z.enum(["private", "public"]).default("private"),
  TIGRIS_PUBLIC_BUCKET: z.string().trim().optional(),
  TIGRIS_PRIVATE_BUCKET: z.string().trim().optional(),
  TIGRIS_PUBLIC_URL: z.string().trim().optional(),
  TIGRIS_ACCESS_KEY_ID: z.string().trim().optional(),
  TIGRIS_SECRET_ACCESS_KEY: z.string().trim().optional(),
  TIGRIS_FORCE_PATH_STYLE: z.string().trim().default("false"),
  /** "local" keeps uploads on disk even when Tigris keys are present. */
  MYSHOP_STORAGE_DRIVER: z.string().trim().optional(),

  // Meilisearch Self-Hosted
  MEILISEARCH_HOST: z.string().trim().optional(),
  MEILISEARCH_API_KEY: z.string().trim().optional(),
  MEILISEARCH_PRODUCT_INDEX: z.string().trim().default("product"),

  // Admin — início de sessão com Google (apenas contas permitidas)
  MEDUSA_BACKEND_URL: z.string().trim().optional(),
  GOOGLE_CLIENT_ID: z.string().trim().optional(),
  GOOGLE_CLIENT_SECRET: z.string().trim().optional(),
  GOOGLE_CALLBACK_URL: z.string().trim().optional(),
  ADMIN_GOOGLE_ALLOWED_EMAILS: z.string().trim().optional(),
  ADMIN_GOOGLE_ALLOWED_DOMAINS: z.string().trim().optional(),

  // Servidor MCP Remoto Multi-Loja (OAuth 2.1 + Streamable HTTP)
  MCP_ENABLED: z.enum(["true", "false"]).default("true"),
  MCP_PUBLIC_URL: z.string().trim().optional(),
  MCP_OAUTH_ISSUER: z.string().trim().optional(),
  MCP_OAUTH_SIGNING_KEY_PEM: z.string().trim().optional(),
  MCP_OAUTH_WEBHOOK_URL: z.string().trim().optional(),
  MCP_OAUTH_WEBHOOK_SECRET: z.string().trim().optional(),
  MCP_TOKEN_PEPPER: z.string().trim().optional(),
  MCP_ALLOW_DCR: z.enum(["true", "false"]).default("true"),
  MCP_APPROVAL_TTL_SECONDS: z.coerce.number().int().min(60).max(3600).default(600),
  MCP_MAX_BULK_ITEMS: z.coerce.number().int().min(1).max(200).default(25),

  // Observabilidade (Sentry)
  SENTRY_DSN: z.string().trim().optional(),
  SENTRY_ENVIRONMENT: z.string().trim().optional(),
  SENTRY_TRACES_SAMPLE_RATE: z.coerce.number().min(0).max(1).default(0.1),

  // Tarefas duráveis (Trigger.dev)
  TRIGGER_API_URL: z.string().trim().default("https://api.trigger.dev"),
  TRIGGER_SECRET_KEY: z.string().trim().optional(),

  // Domínios próprios & cache na borda (Cloudflare for SaaS + Workers KV)
  CLOUDFLARE_ACCOUNT_ID: z.string().trim().optional(),
  CLOUDFLARE_ZONE_ID: z.string().trim().optional(),
  CLOUDFLARE_API_TOKEN: z.string().trim().optional(),
  CLOUDFLARE_SAAS_FALLBACK_ORIGIN: z.string().trim().optional(),
  CLOUDFLARE_TENANT_KV_NAMESPACE_ID: z.string().trim().optional(),

  // Cache/rate limit HTTP opcional na borda Next.js (Upstash Redis)
  UPSTASH_REDIS_REST_URL: z.string().trim().optional(),
  UPSTASH_REDIS_REST_TOKEN: z.string().trim().optional(),
})

export type BackendEnv = z.infer<typeof EnvSchema>

export function toEnvStringRecord(env: BackendEnv): Record<string, string | undefined> {
  return {
    ...env,
    MCP_APPROVAL_TTL_SECONDS: String(env.MCP_APPROVAL_TTL_SECONDS),
    MCP_MAX_BULK_ITEMS: String(env.MCP_MAX_BULK_ITEMS),
    SENTRY_TRACES_SAMPLE_RATE: String(env.SENTRY_TRACES_SAMPLE_RATE),
  }
}

export function isWhatsAppConfigured(): boolean {
  const env = getBackendEnv()
  return isWhatsAppConfiguredFromEnv(toEnvStringRecord(env))
}

export function isResendConfigured(): boolean {
  const env = getBackendEnv()
  return isResendConfiguredFromEnv(toEnvStringRecord(env))
}

export function isTigrisConfigured(): boolean {
  const env = getBackendEnv()
  return isTigrisConfiguredFromEnv(toEnvStringRecord(env))
}

export function getStorageConfig(): ResolvedStorageConfig {
  const env = getBackendEnv()
  return resolveStorageConfig(toEnvStringRecord(env))
}

export function isMeilisearchConfigured(): boolean {
  const env = getBackendEnv()
  return isMeilisearchConfiguredFromEnv(toEnvStringRecord(env))
}

export function isRedisInfraConfigured(): boolean {
  const env = getBackendEnv()
  return isRedisInfraConfiguredFromEnv(toEnvStringRecord(env))
}

export function isSentryConfigured(): boolean {
  const env = getBackendEnv()
  return isSentryConfiguredFromEnv(toEnvStringRecord(env))
}

export function isTriggerConfigured(): boolean {
  const env = getBackendEnv()
  return isTriggerConfiguredFromEnv(toEnvStringRecord(env))
}

export function isCloudflareSaasConfigured(): boolean {
  const env = getBackendEnv()
  return isCloudflareSaasConfiguredFromEnv(toEnvStringRecord(env))
}

export function getBackendIntegrationsSummary(): IntegrationsSummary {
  const env = getBackendEnv()
  return getIntegrationsSummary(toEnvStringRecord(env))
}

let cachedEnv: BackendEnv | null = null
let warnedMissingRedisInProd = false

const MIN_PROD_SECRET_LENGTH = 32

function isWeakOrDefaultSecret(value: string): boolean {
  return (
    value.length < MIN_PROD_SECRET_LENGTH ||
    value.includes("change-me") ||
    value.startsWith("mystore-dev-")
  )
}

export function validateProductionEnv(env: BackendEnv): { warnings: string[] } {
  const warnings: string[] = []
  if (env.NODE_ENV !== "production") {
    return { warnings }
  }

  if (!env.DATABASE_URL) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "DATABASE_URL is required in production"
    )
  }

  const weakSecrets = (
    [
      ["JWT_SECRET", env.JWT_SECRET],
      ["COOKIE_SECRET", env.COOKIE_SECRET],
      ["PREVIEW_SECRET", env.PREVIEW_SECRET],
      ["REVALIDATE_SECRET", env.REVALIDATE_SECRET],
      ["MYSHOP_SSR_SECRET", env.MYSHOP_SSR_SECRET],
    ] as const
  )
    .filter(([, value]) => isWeakOrDefaultSecret(value))
    .map(([name]) => name)

  if (weakSecrets.length > 0) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Production secrets must be unique, non-default, and at least ${MIN_PROD_SECRET_LENGTH} characters: ${weakSecrets.join(", ")}`
    )
  }

  if (
    env.MCP_ENABLED === "true" &&
    (!env.MCP_TOKEN_PEPPER ||
      env.MCP_TOKEN_PEPPER.length < 16 ||
      env.MCP_TOKEN_PEPPER.includes("change-me"))
  ) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "MCP_TOKEN_PEPPER (min 16 chars) is required in production when MCP_ENABLED=true"
    )
  }

  if (!isRedisInfraConfiguredFromEnv(toEnvStringRecord(env))) {
    warnings.push(
      "REDIS_URL nao configurado em producao: rate limiting, cache e limites SSE funcionarao apenas em memoria por instancia."
    )
  }

  return { warnings }
}

export function resetBackendEnvCacheForTests(): void {
  cachedEnv = null
  warnedMissingRedisInProd = false
}

export function getBackendEnv(): BackendEnv {
  if (cachedEnv) {
    return cachedEnv
  }

  const parsed = EnvSchema.safeParse(process.env)
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ")
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Invalid backend environment configuration: ${issues}`
    )
  }

  const env = parsed.data
  const { warnings } = validateProductionEnv(env)
  if (warnings.length > 0 && !warnedMissingRedisInProd) {
    warnedMissingRedisInProd = true
    for (const warning of warnings) {
      console.warn(`[env] ${warning}`)
    }
  }

  cachedEnv = env
  return env
}

export function getTrustedHostList(): string[] {
  const env = getBackendEnv()
  return env.TRUSTED_HOSTS.split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean)
}

export function getAllowedOrigins(): string[] {
  const env = getBackendEnv()
  const raw = [
    env.STORE_CORS,
    env.ADMIN_CORS,
    env.AUTH_CORS,
    env.STOREFRONT_URL,
  ]
    .join(",")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean)

  return Array.from(new Set(raw))
}
