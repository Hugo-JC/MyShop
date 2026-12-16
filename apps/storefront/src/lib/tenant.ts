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
  "lndpage",
  "loja-nao-encontrada",
  "myshop",
  "mystore",
  "not-found",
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

export const isReservedTenantSlug = (value?: string | null): boolean => {
  if (!value) return false
  return RESERVED_TENANT_SLUGS.has(value.trim().toLowerCase())
}

export const normalizeTenantSlug = (value?: string | null): string | null => {
  if (!value) {
    return null
  }

  const normalized = value.trim().toLowerCase()
  return (
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(normalized) &&
    normalized.length >= 2 &&
    normalized.length <= 48 &&
    !RESERVED_TENANT_SLUGS.has(normalized)
  )
    ? normalized
    : null
}

export const DEFAULT_TENANT_SLUG =
  normalizeTenantSlug(process.env.NEXT_PUBLIC_DEFAULT_MYSTORE_SLUG) ||
  "flagship-store"

export const getConfiguredTenantSlugs = (): string[] => {
  const configured = process.env.NEXT_PUBLIC_MYSTORE_TENANTS
    ?.split(",")
    .map(normalizeTenantSlug)
    .filter((slug): slug is string => Boolean(slug))

  return Array.from(
    new Set([
      DEFAULT_TENANT_SLUG,
      "flagship-store",
      "aurora-cove",
      "atelier-nord",
      ...(configured ?? []),
    ])
  )
}

export const resolveTenantSlug = (
  candidates: Array<string | null | undefined>,
  knownTenants?: Iterable<string>
): string => {
  const allowed = knownTenants
    ? new Set(
        Array.from(knownTenants)
          .map((s) => normalizeTenantSlug(s))
          .filter((s): s is string => Boolean(s))
      )
    : null

  for (const candidate of candidates) {
    const normalized = normalizeTenantSlug(candidate)
    if (!normalized) continue
    if (!allowed || allowed.has(normalized)) {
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
  | { kind: "landing" }
  | { kind: "store-not-found-page" }
  | {
      kind: "not-found"
      reason?: "reserved" | "missing" | "invalid"
      requestedSlug?: string
    }

export function resolveTenantPath(
  segments: string[],
  countryCodes: Set<string>,
  knownTenants?: Iterable<string>
): TenantPathResolution {
  const [firstRaw, secondRaw, ...remaining] = segments
  const first = firstRaw?.toLowerCase()
  const second = secondRaw?.toLowerCase()

  if (!first) {
    return { kind: "root" }
  }

  if (first === "lndpage" && segments.length === 1) {
    return { kind: "landing" }
  }

  if (first === "loja-nao-encontrada" && segments.length === 1) {
    return { kind: "store-not-found-page" }
  }

  if (first === "myshop" || first === "mystore") {
    return {
      kind: "not-found",
      reason: "reserved",
      requestedSlug: first,
    }
  }

  const allowedTenants = new Set(
    knownTenants
      ? Array.from(knownTenants)
          .map((s) => normalizeTenantSlug(s))
          .filter((s): s is string => Boolean(s))
      : getConfiguredTenantSlugs()
  )

  const tenantSlug = normalizeTenantSlug(first)
  const secondIsCountry = Boolean(second && countryCodes.has(second))

  if (tenantSlug && allowedTenants.has(tenantSlug) && secondIsCountry) {
    return {
      kind: "tenant",
      tenantSlug,
      countryCode: second!,
      routeSegments: remaining,
    }
  }

  if (countryCodes.has(first)) {
    return { kind: "legacy", countryCode: first, suffix: segments.slice(1) }
  }

  if (secondIsCountry) {
    return {
      kind: "not-found",
      reason: tenantSlug ? "missing" : "invalid",
      requestedSlug: first,
    }
  }

  if (tenantSlug && allowedTenants.has(tenantSlug)) {
    return { kind: "tenant-incomplete", tenantSlug, suffix: segments.slice(1) }
  }

  if (/^[a-z]{2}$/.test(first)) {
    return { kind: "legacy", countryCode: null, suffix: segments.slice(1) }
  }

  return {
    kind: "not-found",
    reason: isReservedTenantSlug(first)
      ? "reserved"
      : tenantSlug
        ? "missing"
        : "invalid",
    requestedSlug: first,
  }
}
