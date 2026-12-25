import {
  RESERVED_STORE_SLUGS,
  RESERVED_TENANT_SLUGS,
  STORE_SLUG_MAX_LENGTH,
  STORE_SLUG_MIN_LENGTH,
  STORE_SLUG_PATTERN,
  deriveUniqueStoreSlug,
  findDuplicateStoreName,
  hasUppercaseLetters,
  isReservedStoreSlug,
  isReservedTenantSlug,
  isValidTenantSlug,
  normalizeStoreNameDisplay,
  normalizeStoreNameKey,
  normalizeStoreSlug,
  normalizeTenantSlug,
  slugifyStoreName,
  validateExplicitStoreSlug,
  validateStoreSlug,
} from "@myshop/tenant-rules"
import type {
  ExplicitSlugValidation,
  SlugValidationResult,
} from "@myshop/tenant-rules"

export {
  RESERVED_STORE_SLUGS,
  RESERVED_TENANT_SLUGS,
  STORE_SLUG_MAX_LENGTH,
  STORE_SLUG_MIN_LENGTH,
  STORE_SLUG_PATTERN,
  deriveUniqueStoreSlug,
  findDuplicateStoreName,
  hasUppercaseLetters,
  isReservedStoreSlug,
  isReservedTenantSlug,
  isValidTenantSlug,
  normalizeStoreNameDisplay,
  normalizeStoreNameKey,
  normalizeStoreSlug,
  normalizeTenantSlug,
  slugifyStoreName,
  validateExplicitStoreSlug,
  validateStoreSlug,
}
export type { ExplicitSlugValidation, SlugValidationResult }

const DEV_DEFAULT_TENANT_SLUG = "flagship-store"

const isProduction = () => process.env.NODE_ENV === "production"

/**
 * Default store used only when explicitly configured (NEXT_PUBLIC_DEFAULT_MYSTORE_SLUG)
 * or, outside production, the seeded dev store.
 */
export const getConfiguredDefaultTenantSlug = (): string | null => {
  const configured = normalizeTenantSlug(
    process.env.NEXT_PUBLIC_DEFAULT_MYSTORE_SLUG
  )
  if (configured) return configured
  return isProduction() ? null : DEV_DEFAULT_TENANT_SLUG
}

export const DEFAULT_TENANT_SLUG = getConfiguredDefaultTenantSlug() ?? ""

/**
 * Development-only override list. In production the active stores come from
 * the backend directory (`GET /store/mystore/directory`).
 */
export const getConfiguredTenantSlugs = (): string[] => {
  if (isProduction()) return []

  const configured =
    process.env.NEXT_PUBLIC_MYSTORE_TENANTS?.split(",")
      .map((slug) => normalizeTenantSlug(slug))
      .filter((slug): slug is string => Boolean(slug)) ?? []

  return Array.from(
    new Set([
      getConfiguredDefaultTenantSlug(),
      DEV_DEFAULT_TENANT_SLUG,
      "aurora-cove",
      "atelier-nord",
      ...configured,
    ].filter((slug): slug is string => Boolean(slug)))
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

  return getConfiguredDefaultTenantSlug() ?? ""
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
