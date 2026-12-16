import { MedusaError } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"

const EnvSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  DATABASE_URL: z.string().trim().min(1).optional(),
  REDIS_URL: z.string().trim().optional(),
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
  JWT_SECRET: z.string().trim().min(8).default("mystore-dev-jwt-secret-change-me"),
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
  TRUSTED_HOSTS: z
    .string()
    .trim()
    .default(
      "localhost,127.0.0.1,myshop.ao,flagship-store.myshop.local,myshop.mystore.local,mystore.local"
    ),
  STOREFRONT_URL: z.string().trim().default("http://localhost:3000"),
  COOKIE_SAME_SITE: z.enum(["auto", "none", "lax"]).default("auto"),
  APPYPAY_BASE_URL: z
    .string()
    .trim()
    .default("https://gwy-api.appypay.co.ao/v2.0"),
  APPYPAY_CLIENT_ID: z.string().trim().optional(),
  APPYPAY_CLIENT_SECRET: z.string().trim().optional(),
  APPYPAY_RESOURCE: z.string().trim().optional(),
  APPYPAY_WEBHOOK_SECRET: z.string().trim().optional(),
})

export type BackendEnv = z.infer<typeof EnvSchema>

export function isAppyPayConfigured(): boolean {
  const env = getBackendEnv()
  return Boolean(
    env.APPYPAY_CLIENT_ID && env.APPYPAY_CLIENT_SECRET && env.APPYPAY_RESOURCE
  )
}

let cachedEnv: BackendEnv | null = null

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

  if (env.NODE_ENV === "production") {
    if (!env.DATABASE_URL) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "DATABASE_URL is required in production"
      )
    }
    if (
      env.JWT_SECRET.includes("change-me") ||
      env.COOKIE_SECRET.includes("change-me") ||
      env.PREVIEW_SECRET.includes("change-me")
    ) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "JWT_SECRET, COOKIE_SECRET, and PREVIEW_SECRET must be rotated before running in production"
      )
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
  const raw = [env.STORE_CORS, env.ADMIN_CORS, env.AUTH_CORS, env.STOREFRONT_URL]
    .join(",")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean)

  return Array.from(new Set(raw))
}
