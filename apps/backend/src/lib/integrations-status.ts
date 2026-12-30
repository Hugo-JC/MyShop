export type IntegrationStatusItem = {
  id:
    | "appypay"
    | "whatsapp"
    | "resend"
    | "tigris_storage"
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
  provider: "tigris" | "local"
  visibility: "private" | "public"
  bucket?: string
  publicBucket?: string
  privateBucket?: string
  region: string
  endpoint?: string
  accessKeyId?: string
  secretAccessKey?: string
  fileUrl?: string
  proxyMode: "custom-domain" | "backend-proxy" | "direct-public" | "local"
  forcePathStyle: boolean
}

/** Removes stray wrapping quotes/spaces often pasted into `.env` values. */
export function cleanEnvValue(value: string | undefined): string | undefined {
  if (value === undefined) return undefined
  const trimmed = value.trim().replace(/^(['"])(.*)\1$/, "$2").trim()
  return trimmed || undefined
}

const DEFAULT_TIGRIS_ENDPOINT = "https://t3.storage.dev"

export function resolveStorageConfig(
  inputEnv: Record<string, string | undefined> = process.env
): ResolvedStorageConfig {
  const rawEnv: Record<string, string | undefined> = {}
  for (const [key, value] of Object.entries(inputEnv)) {
    rawEnv[key] = cleanEnvValue(value)
  }

  // MYSHOP_STORAGE_DRIVER=local keeps uploads on disk (handy in development).
  if ((rawEnv.MYSHOP_STORAGE_DRIVER || "").toLowerCase() === "local") {
    return {
      configured: false,
      provider: "local",
      visibility: "private",
      region: "local",
      proxyMode: "local",
      forcePathStyle: false,
    }
  }

  const singleBucket = rawEnv.TIGRIS_BUCKET?.trim()
  const privateBucket = rawEnv.TIGRIS_PRIVATE_BUCKET?.trim() || singleBucket
  const publicBucket = rawEnv.TIGRIS_PUBLIC_BUCKET?.trim() || singleBucket
  const primaryBucket = privateBucket || publicBucket
  const accessKeyId = rawEnv.TIGRIS_ACCESS_KEY_ID?.trim()
  const secretAccessKey = rawEnv.TIGRIS_SECRET_ACCESS_KEY?.trim()
  const endpointRaw = rawEnv.TIGRIS_ENDPOINT?.trim() || DEFAULT_TIGRIS_ENDPOINT
  const endpoint = endpointRaw.replace(/\/+$/, "")
  const region = rawEnv.TIGRIS_REGION?.trim() || "auto"
  const visibility: "private" | "public" =
    (rawEnv.TIGRIS_BUCKET_VISIBILITY || "private").trim().toLowerCase() === "public"
      ? "public"
      : "private"

  if (primaryBucket && accessKeyId && secretAccessKey) {
    const rawCustomPublicUrl = rawEnv.TIGRIS_PUBLIC_URL?.trim()?.replace(/\/+$/, "")
    // The media-proxy Worker serves /myshop/... directly at its domain root (never /media/myshop/...).
    const customPublicUrl = rawCustomPublicUrl
      ? rawCustomPublicUrl.replace(/\/media$/i, "")
      : undefined
    const backendUrl =
      rawEnv.MEDUSA_BACKEND_URL?.trim()?.replace(/\/+$/, "") ||
      (rawEnv.NODE_ENV !== "production" ? "http://localhost:9000" : "")

    let fileUrl: string
    let proxyMode: ResolvedStorageConfig["proxyMode"]

    if (customPublicUrl) {
      fileUrl = customPublicUrl
      proxyMode = visibility === "private" ? "custom-domain" : "direct-public"
    } else if (visibility === "private") {
      fileUrl = backendUrl ? `${backendUrl}/media` : "/media"
      proxyMode = "backend-proxy"
    } else {
      let defaultFileUrl = `https://${primaryBucket}.t3.storage.dev`
      try {
        const parsed = new URL(endpoint)
        if (parsed.protocol === "https:" && parsed.host) {
          defaultFileUrl = `https://${primaryBucket}.${parsed.host}`
        }
      } catch {
        // keep canonical default
      }
      fileUrl = defaultFileUrl
      proxyMode = "direct-public"
    }

    return {
      configured: true,
      provider: "tigris",
      visibility,
      bucket: primaryBucket,
      publicBucket: publicBucket || primaryBucket,
      privateBucket: privateBucket || primaryBucket,
      region,
      endpoint,
      accessKeyId,
      secretAccessKey,
      fileUrl,
      proxyMode,
      forcePathStyle: rawEnv.TIGRIS_FORCE_PATH_STYLE?.trim() === "true",
    }
  }

  return {
    configured: false,
    provider: "local",
    visibility: "private",
    region: "local",
    privateBucket,
    proxyMode: "local",
    forcePathStyle: false,
  }
}

export function isTigrisConfiguredFromEnv(
  rawEnv: Record<string, string | undefined> = process.env
): boolean {
  return resolveStorageConfig(rawEnv).provider === "tigris"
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
  const tigrisReady = storageConfig.configured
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
        id: "tigris_storage",
        name: "Tigris Storage (Bucket Privado + Proxy Público)",
        category: "storage",
        configured: tigrisReady,
        mode: tigrisReady ? "live" : "fallback",
        summary: tigrisReady
          ? `Bucket ${storageConfig.bucket} (${storageConfig.visibility}) servido via ${storageConfig.proxyMode === "custom-domain" ? storageConfig.fileUrl : storageConfig.proxyMode === "backend-proxy" ? `proxy backend (${storageConfig.fileUrl})` : storageConfig.fileUrl}`
          : "Armazenamento local ativo até configurar TIGRIS_BUCKET (ou TIGRIS_PRIVATE_BUCKET), TIGRIS_ACCESS_KEY_ID e TIGRIS_SECRET_ACCESS_KEY",
        requiredEnvVars: [
          "TIGRIS_ENDPOINT",
          "TIGRIS_BUCKET",
          "TIGRIS_BUCKET_VISIBILITY",
          "TIGRIS_ACCESS_KEY_ID",
          "TIGRIS_SECRET_ACCESS_KEY",
          "TIGRIS_PUBLIC_URL",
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
