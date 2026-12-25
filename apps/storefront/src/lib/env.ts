const DEVELOPMENT_SECRET_DEFAULTS: Record<string, string> = {
  REVALIDATE_SECRET: "mystore-dev-revalidate-secret-change-me",
  MYSHOP_SSR_SECRET: "mystore-dev-ssr-secret-change-me",
}

const PLACEHOLDER_SECRET_MARKERS = [
  "change-me",
  "changeme",
  "dev-secret",
  "placeholder",
]

const MIN_PRODUCTION_SECRET_LENGTH = 16

export const REQUIRED_PRODUCTION_SECRETS = [
  "REVALIDATE_SECRET",
  "MYSHOP_SSR_SECRET",
] as const

export class MissingSecretError extends Error {
  constructor(readonly secretName: string) {
    super(
      `Missing or placeholder secret ${secretName}. Set ${secretName} to a strong random value (e.g. \`openssl rand -base64 32\`) before running in production.`
    )
    this.name = "MissingSecretError"
  }
}

export function isUsableProductionSecret(value: string | undefined): boolean {
  const normalized = value?.trim().toLowerCase() ?? ""
  return (
    normalized.length >= MIN_PRODUCTION_SECRET_LENGTH &&
    !PLACEHOLDER_SECRET_MARKERS.some((marker) => normalized.includes(marker))
  )
}

export function getRequiredSecret(name: string): string {
  const configured = process.env[name]?.trim()

  if (process.env.NODE_ENV === "production") {
    if (configured && isUsableProductionSecret(configured)) {
      return configured
    }
    throw new MissingSecretError(name)
  }

  if (configured) {
    return configured
  }

  const developmentDefault = DEVELOPMENT_SECRET_DEFAULTS[name]
  if (developmentDefault) {
    return developmentDefault
  }

  throw new MissingSecretError(name)
}
