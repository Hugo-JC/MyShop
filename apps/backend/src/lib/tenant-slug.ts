export const STORE_SLUG_MIN_LENGTH = 2
export const STORE_SLUG_MAX_LENGTH = 48
export const STORE_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/**
 * Reserved top-level route segments that cannot be claimed as merchant store slugs.
 * Includes platform routes, auth/admin paths, commerce endpoints, landing routes, and static assets.
 */
export const RESERVED_STORE_SLUGS: ReadonlySet<string> = new Set([
  "admin",
  "api",
  "app",
  "assets",
  "auth",
  "account",
  "about",
  "billing",
  "blog",
  "buy",
  "cart",
  "categories",
  "category",
  "checkout",
  "collection",
  "collections",
  "contact",
  "dashboard",
  "docs",
  "error",
  "favicon",
  "favicon.ico",
  "favorites",
  "favoritos",
  "health",
  "help",
  "images",
  "legal",
  "llms",
  "llms.txt",
  "lndpage",
  "login",
  "logout",
  "loja-nao-encontrada",
  "mail",
  "media",
  "myshop",
  "mystore",
  "not-found",
  "opengraph-image",
  "order",
  "orders",
  "p",
  "pages",
  "pricing",
  "privacy",
  "product",
  "products",
  "public",
  "register",
  "returns",
  "robots",
  "robots.txt",
  "search",
  "settings",
  "shipping",
  "signup",
  "sitemap",
  "sitemap.xml",
  "static",
  "status",
  "store",
  "stores",
  "studio",
  "support",
  "terms",
  "theme-studio",
  "themes",
  "twitter-image",
  "ucp",
  "uploads",
  "verify-account",
  "well-known",
  "wishlist",
  "www",
  "_next",
  ".well-known",
])

export const STORE_NAME_MIN_LENGTH = 2
export const STORE_NAME_MAX_LENGTH = 40

export function normalizeStoreNameKey(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, " ")
}

export function normalizeStoreNameDisplay(raw: string): string {
  return raw.trim().replace(/\s+/g, " ")
}

export function hasUppercaseLetters(raw: string): boolean {
  return /[A-Z]/.test(raw)
}

export function findDuplicateStoreName<
  T extends { id: string; name: string },
>(
  candidateName: string,
  stores: Iterable<T>,
  excludeStoreId?: string
): T | null {
  const key = normalizeStoreNameKey(candidateName)
  if (!key) return null

  for (const store of stores) {
    if (excludeStoreId && store.id === excludeStoreId) continue
    if (normalizeStoreNameKey(store.name) === key) {
      return store
    }
  }

  return null
}

export function normalizeStoreSlug(raw: string): string {
  return raw.trim().toLowerCase()
}

export function isReservedStoreSlug(raw: string): boolean {
  const normalized = normalizeStoreSlug(raw)
  return RESERVED_STORE_SLUGS.has(normalized)
}

export function isValidTenantSlug(value: string): boolean {
  return validateStoreSlug(value).valid
}

export type SlugValidationResult =
  | { valid: true; normalized: string }
  | {
      valid: false
      normalized: string
      code: "invalid_format" | "reserved" | "uppercase_not_allowed"
      reason: string
    }

export function validateStoreSlug(
  raw: string,
  options?: { strictLowercase?: boolean }
): SlugValidationResult {
  const trimmed = raw.trim()
  const normalized = normalizeStoreSlug(trimmed)

  if (options?.strictLowercase && hasUppercaseLetters(trimmed)) {
    const suggested = slugifyStoreName(trimmed)
    return {
      valid: false,
      normalized,
      code: "uppercase_not_allowed",
      reason: `O slug/URL nao pode conter letras maiusculas. O nome da loja no Admin pode usar maiusculas (ex: CapShop), mas o slug e a pesquisa aceitam apenas minusculas (ex: ${suggested || "capshop"}).`,
    }
  }

  if (
    normalized.length < STORE_SLUG_MIN_LENGTH ||
    normalized.length > STORE_SLUG_MAX_LENGTH ||
    !STORE_SLUG_PATTERN.test(normalized)
  ) {
    return {
      valid: false,
      normalized,
      code: "invalid_format",
      reason: `Slug deve ter entre ${STORE_SLUG_MIN_LENGTH} e ${STORE_SLUG_MAX_LENGTH} caracteres, usando apenas letras minusculas, numeros e hifens internos.`,
    }
  }

  if (RESERVED_STORE_SLUGS.has(normalized)) {
    return {
      valid: false,
      normalized,
      code: "reserved",
      reason: `O slug '${normalized}' e reservado pela plataforma MyShop.`,
    }
  }

  return {
    valid: true,
    normalized,
  }
}

/**
 * Converts an arbitrary merchant store name (e.g. "Boutique Luanda & Co.")
 * into a clean, valid, non-reserved store slug.
 */
export function slugifyStoreName(rawName: string): string {
  const ascii = rawName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-")

  let candidate = ascii.slice(0, STORE_SLUG_MAX_LENGTH).replace(/-+$/g, "")

  if (candidate.length < STORE_SLUG_MIN_LENGTH) {
    candidate = `loja-${candidate || "01"}`
  }

  if (RESERVED_STORE_SLUGS.has(candidate)) {
    const prefixed = `loja-${candidate}`
      .slice(0, STORE_SLUG_MAX_LENGTH)
      .replace(/-+$/g, "")
    candidate = RESERVED_STORE_SLUGS.has(prefixed) ? "loja-comercial" : prefixed
  }

  return candidate
}

/**
 * Generates a unique, non-reserved slug given a desired name and a set of taken slugs.
 */
export function deriveUniqueStoreSlug(
  rawName: string,
  existingSlugs: Iterable<string>
): string {
  const taken = new Set(
    Array.from(existingSlugs, (s) => normalizeStoreSlug(s)).filter(Boolean)
  )
  const base = slugifyStoreName(rawName)
  if (!taken.has(base) && !RESERVED_STORE_SLUGS.has(base)) {
    return base
  }

  let counter = 2
  while (counter < 10_000) {
    const suffix = `-${counter}`
    const trimmedBase = base
      .slice(0, Math.max(STORE_SLUG_MIN_LENGTH, STORE_SLUG_MAX_LENGTH - suffix.length))
      .replace(/-+$/g, "")
    const candidate = `${trimmedBase}${suffix}`
    if (!taken.has(candidate) && !RESERVED_STORE_SLUGS.has(candidate)) {
      return candidate
    }
    counter += 1
  }

  return `${base.slice(0, 32)}-${Date.now().toString(36)}`
}
