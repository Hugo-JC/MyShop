export type IntegrationStatusItem = {
  id:
    | "appypay"
    | "whatsapp"
    | "resend"
    | "s3_storage"
    | "meilisearch"
    | "redis_infra"
    | "trigger_dev"
    | "cloudflare_saas"
    | "sentry"
  name: string
  category: "payment" | "notification" | "storage" | "search" | "infrastructure"
  configured: boolean
  mode: "live" | "sandbox" | "fallback"
  summary: string
  requiredEnvVars: string[]
}

export type IntegrationsSummary = {
  checkedAt: string
  items: IntegrationStatusItem[]
}

export function isAppyPayConfiguredFromEnv(
  rawEnv: Record<string, string | undefined> = process.env
): boolean {
  return Boolean(
    rawEnv.APPYPAY_CLIENT_ID?.trim() &&
      rawEnv.APPYPAY_CLIENT_SECRET?.trim() &&
      rawEnv.APPYPAY_RESOURCE?.trim()
  )
}

export function isWhatsAppConfiguredFromEnv(
  rawEnv: Record<string, string | undefined> = process.env
): boolean {
  return Boolean(
    rawEnv.WHATSAPP_ACCESS_TOKEN?.trim() &&
      rawEnv.WHATSAPP_PHONE_NUMBER_ID?.trim()
  )
}

export function isResendConfiguredFromEnv(
  rawEnv: Record<string, string | undefined> = process.env
): boolean {
  return Boolean(
    rawEnv.RESEND_API_KEY?.trim() && rawEnv.RESEND_FROM_EMAIL?.trim()
  )
}

export type ResolvedStorageConfig = {
  configured: boolean
  provider: "backblaze_b2" | "s3_r2" | "local"
  bucket?: string
  region: string
  endpoint?: string
  accessKeyId?: string
  secretAccessKey?: string
  fileUrl?: string
  forcePathStyle: boolean
}

function deriveRegionFromB2Endpoint(endpoint?: string): string | undefined {
  if (!endpoint) return undefined
  const match = endpoint.match(/s3\.([a-z0-9-]+)\.backblazeb2\.com/i)
  return match?.[1]
}

/** Removes stray wrapping quotes/spaces often pasted into `.env` values. */
export function cleanEnvValue(value: string | undefined): string | undefined {
  if (value === undefined) return undefined
  const trimmed = value.trim().replace(/^(['"])(.*)\1$/, "$2").trim()
  return trimmed || undefined
}

/**
 * Backblaze key IDs are hex: 12 chars (master key) or 25 (application key).
 * Anything else is what B2 answers with "Malformed Access Key Id".
 */
export function looksLikeB2KeyId(value: string | undefined): boolean {
  return Boolean(value && /^(?:[0-9a-f]{12}|[0-9a-f]{25})$/i.test(value))
}

export function resolveStorageConfig(
  inputEnv: Record<string, string | undefined> = process.env
): ResolvedStorageConfig {
  const rawEnv: Record<string, string | undefined> = {}
  for (const [key, value] of Object.entries(inputEnv)) {
    rawEnv[key] = cleanEnvValue(value)
  }

  // MYSHOP_STORAGE_DRIVER=local keeps uploads on disk (handy in development).
  if ((rawEnv.MYSHOP_STORAGE_DRIVER || "").toLowerCase() === "local") {
    return { configured: false, provider: "local", region: "local", forcePathStyle: false }
  }

  const b2Bucket = rawEnv.B2_BUCKET?.trim()
  const b2KeyId = rawEnv.B2_KEY_ID?.trim()
  const b2AppKey = rawEnv.B2_APPLICATION_KEY?.trim()
  const b2EndpointRaw = rawEnv.B2_ENDPOINT?.trim()
  const b2Region =
    rawEnv.B2_REGION?.trim() ||
    deriveRegionFromB2Endpoint(b2EndpointRaw) ||
    "us-west-004"
  const b2Endpoint =
    b2EndpointRaw ||
    (rawEnv.B2_REGION?.trim()
      ? `https://s3.${rawEnv.B2_REGION.trim()}.backblazeb2.com`
      : undefined)

  if (b2Bucket && b2KeyId && b2AppKey && (b2Endpoint || rawEnv.B2_FILE_URL?.trim())) {
    const cleanEndpoint = b2Endpoint?.replace(/\/$/, "")
    const b2FileUrl =
      rawEnv.B2_FILE_URL?.trim() ||
      (cleanEndpoint ? `${cleanEndpoint}/${b2Bucket}` : undefined)

    if (b2FileUrl) {
      return {
        configured: true,
        provider: "backblaze_b2",
        bucket: b2Bucket,
        region: b2Region,
        endpoint: cleanEndpoint,
        accessKeyId: b2KeyId,
        secretAccessKey: b2AppKey,
        fileUrl: b2FileUrl,
        forcePathStyle: rawEnv.B2_FORCE_PATH_STYLE?.trim() !== "false",
      }
    }
  }

  const s3Bucket = rawEnv.S3_BUCKET?.trim()
  const s3KeyId = rawEnv.S3_ACCESS_KEY_ID?.trim()
  const s3Secret = rawEnv.S3_SECRET_ACCESS_KEY?.trim()
  const s3FileUrl = rawEnv.S3_FILE_URL?.trim()

  if (s3Bucket && s3KeyId && s3Secret && s3FileUrl) {
    return {
      configured: true,
      provider: "s3_r2",
      bucket: s3Bucket,
      region: rawEnv.S3_REGION?.trim() || "auto",
      endpoint: rawEnv.S3_ENDPOINT?.trim() || undefined,
      accessKeyId: s3KeyId,
      secretAccessKey: s3Secret,
      fileUrl: s3FileUrl,
      forcePathStyle: rawEnv.S3_FORCE_PATH_STYLE?.trim() === "true",
    }
  }

  return {
    configured: false,
    provider: "local",
    region: "local",
    forcePathStyle: false,
  }
}

export function isS3ConfiguredFromEnv(
  rawEnv: Record<string, string | undefined> = process.env
): boolean {
  return resolveStorageConfig(rawEnv).configured
}

export function isB2ConfiguredFromEnv(
  rawEnv: Record<string, string | undefined> = process.env
): boolean {
  return resolveStorageConfig(rawEnv).provider === "backblaze_b2"
}

export function isMeilisearchConfiguredFromEnv(
  rawEnv: Record<string, string | undefined> = process.env
): boolean {
  return Boolean(
    rawEnv.MEILISEARCH_HOST?.trim() && rawEnv.MEILISEARCH_API_KEY?.trim()
  )
}

export function isRedisInfraConfiguredFromEnv(
  rawEnv: Record<string, string | undefined> = process.env
): boolean {
  return Boolean(
    rawEnv.REDIS_URL?.trim() ||
      rawEnv.EVENTS_REDIS_URL?.trim() ||
      rawEnv.WE_REDIS_URL?.trim() ||
      rawEnv.LOCKING_REDIS_URL?.trim()
  )
}

export function isTriggerConfiguredFromEnv(
  rawEnv: Record<string, string | undefined> = process.env
): boolean {
  return Boolean(rawEnv.TRIGGER_SECRET_KEY?.trim())
}

export function isCloudflareSaasConfiguredFromEnv(
  rawEnv: Record<string, string | undefined> = process.env
): boolean {
  return Boolean(
    rawEnv.CLOUDFLARE_ZONE_ID?.trim() &&
      rawEnv.CLOUDFLARE_API_TOKEN?.trim() &&
      rawEnv.CLOUDFLARE_SAAS_FALLBACK_ORIGIN?.trim()
  )
}

export function isSentryConfiguredFromEnv(
  rawEnv: Record<string, string | undefined> = process.env
): boolean {
  return Boolean(rawEnv.SENTRY_DSN?.trim())
}

export function getIntegrationsSummary(
  rawEnv: Record<string, string | undefined> = process.env
): IntegrationsSummary {
  const appypayReady = isAppyPayConfiguredFromEnv(rawEnv)
  const whatsappReady = isWhatsAppConfiguredFromEnv(rawEnv)
  const resendReady = isResendConfiguredFromEnv(rawEnv)
  const storageConfig = resolveStorageConfig(rawEnv)
  const s3Ready = storageConfig.configured
  const meilisearchReady = isMeilisearchConfiguredFromEnv(rawEnv)
  const redisReady = isRedisInfraConfiguredFromEnv(rawEnv)
  const redisLuaReady = rawEnv.REDIS_SUPPORTS_LUA === "true"
  const triggerReady = isTriggerConfiguredFromEnv(rawEnv)
  const cloudflareSaasReady = isCloudflareSaasConfiguredFromEnv(rawEnv)
  const sentryReady = isSentryConfiguredFromEnv(rawEnv)

  const appypayHost = (() => {
    try {
      return new URL(
        rawEnv.APPYPAY_BASE_URL || "https://gwy-api.appypay.co.ao/v2.0"
      ).host
    } catch {
      return "gwy-api.appypay.co.ao"
    }
  })()

  const meilisearchHost = (() => {
    if (!rawEnv.MEILISEARCH_HOST) return null
    try {
      return new URL(rawEnv.MEILISEARCH_HOST).host
    } catch {
      return rawEnv.MEILISEARCH_HOST
    }
  })()

  return {
    checkedAt: new Date().toISOString(),
    items: [
      {
        id: "appypay",
        name: "AppyPay Angola (GPO & Referência)",
        category: "payment",
        configured: appypayReady,
        mode: appypayReady ? "live" : "sandbox",
        summary: appypayReady
          ? `OAuth2 ativo via ${appypayHost} (Multicaixa Express e Referência)`
          : "Modo de simulação local (configure Client ID, Secret e Resource AppyPay)",
        requiredEnvVars: [
          "APPYPAY_CLIENT_ID",
          "APPYPAY_CLIENT_SECRET",
          "APPYPAY_RESOURCE",
          "APPYPAY_WEBHOOK_SECRET",
        ],
      },
      {
        id: "whatsapp",
        name: "WhatsApp Business (Meta Cloud API)",
        category: "notification",
        configured: whatsappReady,
        mode: whatsappReady ? "live" : "fallback",
        summary: whatsappReady
          ? `Canal principal para clientes em Angola (v${rawEnv.WHATSAPP_API_VERSION || "20.0"})`
          : "Registo seguro em log local até configurar token e Phone Number ID",
        requiredEnvVars: [
          "WHATSAPP_ACCESS_TOKEN",
          "WHATSAPP_PHONE_NUMBER_ID",
        ],
      },
      {
        id: "resend",
        name: "Resend Email Transacional",
        category: "notification",
        configured: resendReady,
        mode: resendReady ? "live" : "fallback",
        summary: resendReady
          ? `Remetente configurado (${rawEnv.RESEND_FROM_EMAIL})`
          : "Aguarda RESEND_API_KEY e RESEND_FROM_EMAIL verificado",
        requiredEnvVars: ["RESEND_API_KEY", "RESEND_FROM_EMAIL"],
      },
      {
        id: "s3_storage",
        name:
          storageConfig.provider === "s3_r2"
            ? "Armazenamento S3 / Cloudflare R2"
            : "Backblaze B2 Cloud Storage",
        category: "storage",
        configured: s3Ready,
        mode: s3Ready ? "live" : "fallback",
        summary:
          storageConfig.provider === "backblaze_b2"
            ? `Backblaze B2 ativo no bucket ${storageConfig.bucket} (${storageConfig.region})`
            : storageConfig.provider === "s3_r2"
              ? `Bucket ${storageConfig.bucket} (${storageConfig.endpoint ? "R2 / S3 compatível" : storageConfig.region})`
              : "Armazenamento local ativo até preencher B2_BUCKET, B2_KEY_ID e B2_APPLICATION_KEY",
        requiredEnvVars: [
          "B2_BUCKET",
          "B2_REGION",
          "B2_ENDPOINT",
          "B2_KEY_ID",
          "B2_APPLICATION_KEY",
          "B2_FILE_URL",
        ],
      },
      {
        id: "meilisearch",
        name: "Meilisearch InstantSearch (AOA)",
        category: "search",
        configured: meilisearchReady,
        mode: meilisearchReady ? "live" : "fallback",
        summary: meilisearchReady
          ? `Motor ativo em ${meilisearchHost} com índice de preços AOA/EUR/USD`
          : "Pesquisa nativa Medusa ativa (suporte AOA sincronizado)",
        requiredEnvVars: ["MEILISEARCH_HOST", "MEILISEARCH_API_KEY"],
      },
      {
        id: "redis_infra",
        name: "Redis Event Bus, Workflows e Locking",
        category: "infrastructure",
        configured: redisReady && redisLuaReady,
        mode: redisReady && redisLuaReady ? "live" : "fallback",
        summary:
          redisReady && redisLuaReady
            ? "Event Bus, Workflow Engine e Distributed Locking ligados ao Redis (Lua ativo)"
            : redisReady
              ? "REDIS_URL definido mas REDIS_SUPPORTS_LUA=false (módulos distribuídos em espera)"
              : "Módulos locais em memória ativos para desenvolvimento",
        requiredEnvVars: ["REDIS_URL", "REDIS_SUPPORTS_LUA"],
      },
      {
        id: "trigger_dev",
        name: "Trigger.dev (Tarefas Duráveis)",
        category: "infrastructure",
        configured: triggerReady,
        mode: triggerReady ? "live" : "fallback",
        summary: triggerReady
          ? "Dispatcher durável ativo para retries, notificações e reconciliação"
          : "Fallback para fila local/BullMQ até configurar TRIGGER_SECRET_KEY",
        requiredEnvVars: ["TRIGGER_SECRET_KEY"],
      },
      {
        id: "cloudflare_saas",
        name: "Cloudflare for SaaS (Domínios & Edge KV)",
        category: "infrastructure",
        configured: cloudflareSaasReady,
        mode: cloudflareSaasReady ? "live" : "fallback",
        summary: cloudflareSaasReady
          ? "Provisionamento SSL e sincronização de domínios próprios ativos"
          : "Resolução local por base de dados até configurar zona/token Cloudflare",
        requiredEnvVars: [
          "CLOUDFLARE_ZONE_ID",
          "CLOUDFLARE_API_TOKEN",
          "CLOUDFLARE_SAAS_FALLBACK_ORIGIN",
        ],
      },
      {
        id: "sentry",
        name: "Sentry (Monitorização de Erros)",
        category: "infrastructure",
        configured: sentryReady,
        mode: sentryReady ? "live" : "fallback",
        summary: sentryReady
          ? `Reportes de erro ativos (${rawEnv.SENTRY_ENVIRONMENT || rawEnv.NODE_ENV || "development"})`
          : "Sem envio externo até configurar SENTRY_DSN",
        requiredEnvVars: ["SENTRY_DSN"],
      },
    ],
  }
}
