const RESERVED_TENANT_SLUGS = new Set([
  "api",
  "ucp",
  "buy",
  "admin",
  "login",
  "register",
  "dashboard",
  "account",
  "auth",
  "checkout",
  "settings",
  "_next",
  "images",
  "assets",
  "robots",
  "sitemap",
  "favicon",
  "llms",
  "opengraph-image",
  "twitter-image",
  "well-known",
])

export const normalizeTenantSlug = (value?: string | null): string | null => {
  if (!value) {
    return null
  }

  const normalized = value.trim().toLowerCase()
  return (
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(normalized) &&
    !RESERVED_TENANT_SLUGS.has(normalized)
  )
    ? normalized
    : null
}

export const DEFAULT_TENANT_SLUG =
  normalizeTenantSlug(process.env.NEXT_PUBLIC_DEFAULT_MYSTORE_SLUG) || "myshop"

export const getConfiguredTenantSlugs = (): string[] => {
  const configured = process.env.NEXT_PUBLIC_MYSTORE_TENANTS
    ?.split(",")
    .map(normalizeTenantSlug)
    .filter((slug): slug is string => Boolean(slug))
  const mockTenants =
    !process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL ||
    !process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY
      ? ["aurora-cove", "atelier-nord"]
      : []

  return Array.from(
    new Set([
      DEFAULT_TENANT_SLUG,
      "myshop",
      ...mockTenants,
      ...(configured ?? []),
    ])
  )
}

export const resolveTenantSlug = (
  candidates: Array<string | null | undefined>
): string => {
  const configured = getConfiguredTenantSlugs()

  for (const candidate of candidates) {
    const normalized = normalizeTenantSlug(candidate)
    if (normalized && configured.includes(normalized)) {
      return normalized
    }
  }

  return DEFAULT_TENANT_SLUG
}

export type TenantPathResolution =
  | {
      kind: "tenant"
      tenantSlug: string
      countryCode: string
      routeSegments: string[]
    }
  | {
      kind: "tenant-incomplete"
      tenantSlug: string
      suffix: string[]
    }
  | {
      kind: "legacy"
      countryCode: string | null
      suffix: string[]
    }
  | { kind: "root" }
  | { kind: "not-found" }

export function resolveTenantPath(
  segments: string[],
  countryCodes: Set<string>
): TenantPathResolution {
  const [firstRaw, secondRaw, ...remaining] = segments
  const first = firstRaw?.toLowerCase()
  const second = secondRaw?.toLowerCase()
  const configuredTenants = getConfiguredTenantSlugs()
  const tenantSlug = normalizeTenantSlug(first)
  const secondIsCountry = Boolean(second && countryCodes.has(second))

  if (tenantSlug && configuredTenants.includes(tenantSlug) && secondIsCountry) {
    return {
      kind: "tenant",
      tenantSlug,
      countryCode: second!,
      routeSegments: remaining,
    }
  }

  if (first && countryCodes.has(first)) {
    return { kind: "legacy", countryCode: first, suffix: segments.slice(1) }
  }

  if (secondIsCountry) {
    return { kind: "not-found" }
  }

  if (tenantSlug && configuredTenants.includes(tenantSlug)) {
    return { kind: "tenant-incomplete", tenantSlug, suffix: segments.slice(1) }
  }

  if (!first) {
    return { kind: "root" }
  }

  if (/^[a-z]{2}$/.test(first)) {
    return { kind: "legacy", countryCode: null, suffix: segments.slice(1) }
  }

  return { kind: "not-found" }
}
