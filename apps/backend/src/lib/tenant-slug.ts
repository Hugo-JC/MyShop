export const STORE_SLUG_MIN_LENGTH = 2
export const STORE_SLUG_MAX_LENGTH = 48
export const STORE_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/**
 * Reserved top-level route segments that cannot be claimed as merchant store slugs.
 * Includes platform routes, auth/admin paths, commerce endpoints, and static assets.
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
  "favicon.ico",
  "favorites",
  "favoritos",
  "health",
  "help",
  "images",
  "legal",
  "llms",
  "llms.txt",
  "login",
  "logout",
  "mail",
  "media",
  "myshop",
  "mystore",
  "not-found",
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
  "ucp",
  "uploads",
  "verify-account",
  "wishlist",
  "www",
  "_next",
  ".well-known",
])

export function normalizeStoreSlug(raw: string): string {
  return raw.trim().toLowerCase()
}

export function isReservedStoreSlug(raw: string): boolean {
  const normalized = normalizeStoreSlug(raw)
  return RESERVED_STORE_SLUGS.has(normalized)
}

export type SlugValidationResult =
  | { valid: true; normalized: string }
  | {
      valid: false
      normalized: string
      code: "invalid_format" | "reserved"
      reason: string
    }

export function validateStoreSlug(raw: string): SlugValidationResult {
  const normalized = normalizeStoreSlug(raw)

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
