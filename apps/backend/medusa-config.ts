import { defineConfig, loadEnv } from "@medusajs/framework/utils"
import type { ConfigModule } from "@medusajs/framework/types"
import { getBackendEnv } from "./src/lib/env"
import { resolveStorageConfig } from "./src/lib/integrations-status"

loadEnv(process.env.NODE_ENV || "development", process.cwd())

const env = getBackendEnv()
const storageConfig = resolveStorageConfig(env)

const dynamicModules: NonNullable<ConfigModule["modules"]> = [
  {
    resolve: "./src/modules/myshop",
  },
  {
    resolve: "./src/modules/wishlist",
  },
  {
    resolve: "@medusajs/medusa/payment",
    options: {
      providers: [
        {
          resolve: "./src/modules/appypay-payment",
          id: "appypay",
          options: {
            authUrl: env.APPYPAY_AUTH_URL,
            baseUrl: env.APPYPAY_BASE_URL,
            clientId: env.APPYPAY_CLIENT_ID,
            clientSecret: env.APPYPAY_CLIENT_SECRET,
            resource: env.APPYPAY_RESOURCE,
            gpoPaymentMethod: env.APPYPAY_GPO_PAYMENT_METHOD,
            refPaymentMethod: env.APPYPAY_REF_PAYMENT_METHOD,
            entity: env.APPYPAY_ENTITY,
          },
        },
      ],
    },
  },
  {
    resolve: "@medusajs/medusa/notification",
    options: {
      providers: [
        {
          resolve: "./src/modules/whatsapp-notification",
          id: "whatsapp",
          options: {
            channels: ["whatsapp"],
            accessToken: env.WHATSAPP_ACCESS_TOKEN,
            phoneNumberId: env.WHATSAPP_PHONE_NUMBER_ID,
            apiVersion: env.WHATSAPP_API_VERSION,
            defaultTemplate: env.WHATSAPP_DEFAULT_TEMPLATE,
            templateLanguage: env.WHATSAPP_TEMPLATE_LANGUAGE,
          },
        },
        {
          resolve: "./src/modules/resend-notification",
          id: "resend",
          options: {
            channels: ["email"],
            apiKey: env.RESEND_API_KEY,
            fromEmail: env.RESEND_FROM_EMAIL,
            fromName: env.RESEND_FROM_NAME,
          },
        },
      ],
    },
  },
]

// Backblaze B2 (primary) or Cloudflare R2 / S3 compatible media storage
if (
  storageConfig.configured &&
  storageConfig.bucket &&
  storageConfig.accessKeyId &&
  storageConfig.secretAccessKey &&
  storageConfig.fileUrl
) {
  dynamicModules.push({
    resolve: "@medusajs/medusa/file",
    options: {
      providers: [
        {
          resolve: "@medusajs/medusa/file-s3",
          id: "s3",
          options: {
            file_url: storageConfig.fileUrl,
            access_key_id: storageConfig.accessKeyId,
            secret_access_key: storageConfig.secretAccessKey,
            region: storageConfig.region,
            bucket: storageConfig.bucket,
            endpoint: storageConfig.endpoint,
            additional_client_config: storageConfig.forcePathStyle
              ? { forcePathStyle: true }
              : undefined,
          },
        },
      ],
    },
  })
}

// Redis/Lua is required by BullMQ and Medusa's workflow, event bus, and locking modules.
// Garnet and other Redis-compatible servers that disable scripting must not enable these modules.
const redisSupportsLua = env.REDIS_SUPPORTS_LUA === "true"
if (redisSupportsLua) {
  const eventsRedisUrl = env.EVENTS_REDIS_URL || env.REDIS_URL
  if (eventsRedisUrl) {
    dynamicModules.push({
      resolve: "@medusajs/medusa/event-bus-redis",
      options: {
        redisUrl: eventsRedisUrl,
      },
    })
  }

  const workflowRedisUrl = env.WE_REDIS_URL || env.REDIS_URL
  if (workflowRedisUrl) {
    dynamicModules.push({
      resolve: "@medusajs/medusa/workflow-engine-redis",
      options: {
        redis: {
          redisUrl: workflowRedisUrl,
        },
      },
    })
  }

  const lockingRedisUrl = env.LOCKING_REDIS_URL || env.REDIS_URL
  if (lockingRedisUrl) {
    dynamicModules.push({
      resolve: "@medusajs/medusa/locking",
      options: {
        providers: [
          {
            resolve: "@medusajs/medusa/locking-redis",
            id: "locking-redis",
            is_default: true,
            options: {
              redisUrl: lockingRedisUrl,
            },
          },
        ],
      },
    })
  }
}

const dynamicPlugins: NonNullable<ConfigModule["plugins"]> = []

// Optional Meilisearch self-hosted integration (activated when env + package exist)
if (env.MEILISEARCH_HOST && env.MEILISEARCH_API_KEY) {
  let hasMeilisearchPlugin = false
  try {
    require.resolve("@rokmohar/medusa-plugin-meilisearch")
    hasMeilisearchPlugin = true
  } catch {
    hasMeilisearchPlugin = false
  }

  if (hasMeilisearchPlugin) {
    dynamicPlugins.push({
      resolve: "@rokmohar/medusa-plugin-meilisearch",
      options: {
        config: {
          host: env.MEILISEARCH_HOST,
          apiKey: env.MEILISEARCH_API_KEY,
        },
        settings: {
          [env.MEILISEARCH_PRODUCT_INDEX || "product"]: {
            indexSettings: {
              searchableAttributes: [
                "title",
                "description",
                "option_values",
                "category",
              ],
              displayedAttributes: [
                "id",
                "title",
                "description",
                "handle",
                "thumbnail",
                "category",
                "labels",
                "option_values",
                "min_price_aoa",
                "max_price_aoa",
                "original_price_aoa",
                "on_sale_aoa",
                "min_price_eur",
                "max_price_eur",
                "min_price_usd",
                "max_price_usd",
              ],
            },
            primaryKey: "id",
          },
        },
      },
    })
    dynamicModules.push({
      resolve: "@medusajs/medusa/search",
      options: {
        providers: [
          {
            resolve: "@rokmohar/medusa-plugin-meilisearch/providers/meilisearch",
            id: "meilisearch",
            options: {
              config: {
                host: env.MEILISEARCH_HOST,
                apiKey: env.MEILISEARCH_API_KEY,
              },
            },
          },
        ],
      },
    })
  }
}

module.exports = defineConfig({
  admin: {
    vite: () => ({
      plugins: [
        {
          name: "myshop-shopify-polaris-admin",
          transformIndexHtml(html: string) {
            const headInjection = [
              '<link rel="preconnect" href="https://fonts.googleapis.com" />',
              '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />',
              '<link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />',
              '<script>(function(){try{if(!localStorage.getItem("lng"))localStorage.setItem("lng","ptPT");if(!localStorage.getItem("medusa_admin_theme"))localStorage.setItem("medusa_admin_theme","light");document.documentElement.lang="pt-PT";if(localStorage.getItem("medusa_admin_theme")==="light"){document.documentElement.classList.remove("dark");document.documentElement.classList.add("light");}}catch(e){}})();</script>',
            ].join("\n")

            let updated = html
              .replace(/<html([^>]*)>/i, '<html$1 lang="pt-PT" class="light">')
              .replace(/<title>.*?<\/title>/i, "<title>MyShop Admin</title>")

            if (!updated.includes("Plus+Jakarta+Sans")) {
              updated = updated.replace("</head>", `${headInjection}\n</head>`)
            }
            return updated
          },
          transform(code: string, id: string) {
            if (
              id.endsWith(".medusa/client/entry.jsx") &&
              !code.includes("src/admin/styles/shopify-theme.css")
            ) {
              return {
                code: code.replace(
                  /import\s+["']\.\/index\.css["'];?/,
                  '$&\nimport "../../src/admin/styles/shopify-theme.css"'
                ),
                map: null,
              }
            }
            return null
          },
        },
      ],
    }),
  },
  projectConfig: {
    databaseUrl: env.DATABASE_URL,
    redisUrl: redisSupportsLua ? env.REDIS_URL : undefined,
    http: {
      storeCors: env.STORE_CORS,
      adminCors: env.ADMIN_CORS,
      authCors: env.AUTH_CORS,
      jwtSecret: env.JWT_SECRET,
      cookieSecret: env.COOKIE_SECRET,
    },
  },
  modules: dynamicModules,
  plugins: dynamicPlugins,
})
