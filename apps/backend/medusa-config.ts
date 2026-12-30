import { existsSync } from "node:fs"
import path from "node:path"
import { defineConfig, loadEnv } from "@medusajs/framework/utils"
import type { ConfigModule, InputConfigModules } from "@medusajs/framework/types"
import { getBackendEnv, toEnvStringRecord } from "./src/lib/env"
import { resolveStorageConfig } from "./src/lib/integrations-status"

loadEnv(process.env.NODE_ENV || "development", process.cwd())

// The monorepo keeps shared local config (see root .env.example) at the repo
// root, which Medusa's loader never reads from the backend folder. Load those
// files too (any mode) without overriding anything already in the environment.
if (typeof process.loadEnvFile === "function") {
  const rootDir = path.resolve(process.cwd(), "../..")
  for (const file of [".env.development.local", ".env.local", ".env"]) {
    const envFile = path.join(rootDir, file)
    if (existsSync(envFile)) {
      process.loadEnvFile(envFile)
    }
  }
}

const env = getBackendEnv()
const storageConfig = resolveStorageConfig(toEnvStringRecord(env))

function resolveDatabaseDriverOptions(databaseUrl?: string) {
  if (!databaseUrl) {
    return undefined
  }
  try {
    const parsed = new URL(databaseUrl)
    const hostname = parsed.hostname.toLowerCase()
    const sslmode = parsed.searchParams.get("sslmode")?.toLowerCase()
    if (sslmode === "disable") {
      return undefined
    }
    const isNeon = hostname.endsWith(".neon.tech")
    if (isNeon || sslmode === "verify-full" || sslmode === "verify-ca") {
      return {
        connection: {
          ssl: { rejectUnauthorized: true },
        },
      }
    }
    if (sslmode && sslmode !== "disable") {
      return {
        connection: {
          ssl: { rejectUnauthorized: false },
        },
      }
    }
  } catch {
    return undefined
  }
  return undefined
}

const databaseDriverOptions = resolveDatabaseDriverOptions(env.DATABASE_URL)

// Brand assets for the Admin SPA live in `apps/backend/public`, so Vite serves
// them under the admin base path (`/app/myshop-icon-dark.svg`) and copies them
// into the admin build output.
const adminPublicDir =
  [
    path.resolve(process.cwd(), "public"),
    path.resolve(process.cwd(), "apps/backend/public"),
  ].find((dir) => existsSync(dir)) ?? path.resolve(process.cwd(), "public")

// O mapa de exports do @lobehub/icons aponta para ficheiros que não existem no
// pacote (`es/<Icon>/Color.mjs`); os ícones reais vivem em `es/<Icon>/components/`.
// Apontamos os usados no painel Apps/MCP para os ficheiros reais.
const lobehubIconsDir =
  [
    path.resolve(process.cwd(), "node_modules", "@lobehub", "icons"),
    path.resolve(process.cwd(), "apps", "backend", "node_modules", "@lobehub", "icons"),
  ].find((dir) => existsSync(dir)) ?? ""

const lobehubIconAliases: Record<string, string> = lobehubIconsDir
  ? Object.fromEntries(
      [
        ["Claude/Color", "Claude", "Color"],
        ["Cursor/Mono", "Cursor", "Mono"],
        ["MCP/Mono", "MCP", "Mono"],
        ["N8n/Color", "N8n", "Color"],
        ["OpenAI/Mono", "OpenAI", "Mono"],
      ].map(([specifier, folder, variant]) => [
        `@lobehub/icons/es/${specifier}`,
        path.join(lobehubIconsDir, "es", folder, "components", `${variant}.mjs`),
      ])
    )
  : {}

const dynamicModules: InputConfigModules = [
  {
    resolve: "./src/modules/myshop",
  },
  {
    resolve: "./src/modules/wishlist",
  },
  {
    resolve: "./src/modules/mcp",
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

// Tigris Storage (S3-compatible, private bucket served via Cloudflare Worker / proxy)
if (
  storageConfig.provider === "tigris" &&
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
          resolve: "./src/modules/tigris-file",
          id: "s3",
          options: {
            file_url: storageConfig.fileUrl,
            access_key_id: storageConfig.accessKeyId,
            secret_access_key: storageConfig.secretAccessKey,
            region: storageConfig.region,
            bucket: storageConfig.bucket,
            private_bucket: storageConfig.privateBucket,
            public_bucket: storageConfig.publicBucket,
            endpoint: storageConfig.endpoint,
            proxy_mode: storageConfig.proxyMode,
            additional_client_config: {
              ...(storageConfig.forcePathStyle ? { forcePathStyle: true } : {}),
            },
          },
        },
      ],
    },
  })
}

// Admin sign-in with Google. The admin login page reads its redirect providers
// from the auth module, so the Google button appears once this is configured.
// Medusa's defineConfig restricts the `user` actor to ["emailpass"] unless
// projectConfig.http.authMethodsPerActor.user is declared, which blocks the
// Google provider even when it is registered.
const adminAuthMethods = ["emailpass"]

if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) {
  adminAuthMethods.push("google")
  const backendUrl = (env.MEDUSA_BACKEND_URL || "http://localhost:9000").replace(/\/+$/, "")
  dynamicModules.push({
    resolve: "@medusajs/medusa/auth",
    options: {
      providers: [
        // Adding `providers` replaces the default set, so emailpass is re-declared.
        {
          resolve: "@medusajs/medusa/auth-emailpass",
          id: "emailpass",
        },
        {
          resolve: "@medusajs/medusa/auth-google",
          id: "google",
          options: {
            clientId: env.GOOGLE_CLIENT_ID,
            clientSecret: env.GOOGLE_CLIENT_SECRET,
            // The admin sends its own login URL as callback_url; this is the fallback.
            callbackUrl:
              env.GOOGLE_CALLBACK_URL || `${backendUrl}/app/login?auth_provider=google`,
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

module.exports = defineConfig({
  admin: {
    vite: () => ({
      publicDir: adminPublicDir,
      resolve: {
        alias: lobehubIconAliases,
      },
      plugins: [
        {
          name: "myshop-admin-design-system",
          transformIndexHtml: {
            // Runs before Vite's own HTML asset rewrite so the public logo URL
            // gets the admin base path (`/app/...`) in both dev and build.
            order: "pre" as const,
            handler(html: string) {
              const headInjection = [
                '<link rel="preconnect" href="https://fonts.googleapis.com" />',
                '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />',
                '<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Roboto:wght@400;500;700&display=swap" rel="stylesheet" />',
                '<link rel="icon" type="image/svg+xml" href="/myshop-icon-dark.svg" />',
                '<link rel="apple-touch-icon" href="/myshop-icon-dark.svg" />',
                '<script>(function(){try{["/","/app"].forEach(function(p){document.cookie="lng=; Max-Age=0; path="+p;});if(localStorage.getItem("lng")!=="ptPT")localStorage.setItem("lng","ptPT");var saved=localStorage.getItem("medusa_admin_theme");var mode=saved==="dark"||saved==="light"?saved:"light";if(!saved)localStorage.setItem("medusa_admin_theme",mode);document.documentElement.lang="pt-PT";document.documentElement.classList.remove("light","dark");document.documentElement.classList.add(mode);if(window.location.pathname.indexOf("/mcp-consent")!==-1&&window.location.search.indexOf("client_id=")!==-1&&window.location.search.indexOf("code_challenge=")!==-1){sessionStorage.setItem("_myshop_mcp_oauth_search",window.location.search);}}catch(e){}})();</script>',
              ].join("\n")

              let updated = html
                .replace(/<html(?![^>]*\blang=)([^>]*)>/i, '<html$1 lang="pt-PT">')
                .replace(/<title>.*?<\/title>/i, "<title>MyShop Admin</title>")
                .replace(/<link[^>]*data-placeholder-favicon[^>]*>\s*/i, "")

              if (!updated.includes("myshop-icon-dark.svg")) {
                updated = updated.replace("</head>", `${headInjection}\n</head>`)
              }
              return updated
            },
          },
          transform(code: string, id: string) {
            if (
              id.endsWith(".medusa/client/entry.jsx") &&
              !code.includes("src/admin/styles/shopify-theme.css")
            ) {
              return {
                code: code.replace(
                  /import\s+["']\.\/index\.css["'];?/,
                  '$&\nimport "../../src/admin/styles/shopify-theme.css"\nimport "../../src/admin/shell/index.tsx"'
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
    ...(databaseDriverOptions ? { databaseDriverOptions } : {}),
    redisUrl: redisSupportsLua ? env.REDIS_URL : undefined,
    http: {
      storeCors: env.STORE_CORS,
      adminCors: env.ADMIN_CORS,
      authCors: env.AUTH_CORS,
      jwtSecret: env.JWT_SECRET,
      cookieSecret: env.COOKIE_SECRET,
      authMethodsPerActor: {
        user: adminAuthMethods,
      },
    },
  },
  modules: dynamicModules,
  plugins: dynamicPlugins,
})
