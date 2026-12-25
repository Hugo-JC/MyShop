"use strict"

const STORE_SLUG_MIN_LENGTH = 2
const STORE_SLUG_MAX_LENGTH = 48
const STORE_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/**
 * Reserved top-level route segments that cannot be claimed as merchant store slugs.
 * Includes platform routes, auth/admin paths, commerce endpoints, landing routes, and static assets.
 */
const RESERVED_STORE_SLUGS = new Set([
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

const STORE_NAME_MIN_LENGTH = 2
const STORE_NAME_MAX_LENGTH = 40

function normalizeStoreNameKey(raw) {
  return String(raw ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
}

function normalizeStoreNameDisplay(raw) {
  return String(raw ?? "")
    .trim()
    .replace(/\s+/g, " ")
}

function hasUppercaseLetters(raw) {
  return /[A-Z]/.test(String(raw ?? ""))
}

function findDuplicateStoreName(candidateName, stores, excludeStoreId) {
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

function normalizeStoreSlug(raw) {
  return String(raw ?? "")
    .trim()
    .toLowerCase()
}

function isReservedStoreSlug(raw) {
  return RESERVED_STORE_SLUGS.has(normalizeStoreSlug(raw))
}

function isReservedTenantSlug(value) {
  if (!value) return false
  return RESERVED_STORE_SLUGS.has(String(value).trim().toLowerCase())
}

function normalizeTenantSlug(value) {
  if (!value) {
    return null
  }

  const normalized = String(value).trim().toLowerCase()
  return STORE_SLUG_PATTERN.test(normalized) &&
    normalized.length >= STORE_SLUG_MIN_LENGTH &&
    normalized.length <= STORE_SLUG_MAX_LENGTH &&
    !RESERVED_STORE_SLUGS.has(normalized)
    ? normalized
    : null
}

function isValidTenantSlug(value) {
  return validateStoreSlug(value).valid
}

function validateStoreSlug(raw, options) {
  const trimmed = String(raw ?? "").trim()
  const normalized = normalizeStoreSlug(trimmed)

  if (options && options.strictLowercase && hasUppercaseLetters(trimmed)) {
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

function validateExplicitStoreSlug(raw) {
  const trimmed = String(raw ?? "").trim()
  const lower = trimmed.toLowerCase()
  const suggested = slugifyStoreName(trimmed)

  if (hasUppercaseLetters(trimmed)) {
    return {
      valid: false,
      code: "uppercase_not_allowed",
      reason: `O slug/URL nao pode conter letras maiusculas. O nome no Admin aceita maiusculas (ex: CapShop), mas o endereco e a pesquisa usam apenas minusculas (ex: ${suggested || "capshop"}).`,
      suggested,
    }
  }

  if (isReservedTenantSlug(lower)) {
    return {
      valid: false,
      code: "reserved",
      reason: `O slug '${lower}' e reservado pela plataforma MyShop.`,
      suggested: suggested || "loja-comercial",
    }
  }

  if (!normalizeTenantSlug(lower)) {
    return {
      valid: false,
      code: "invalid_format",
      reason:
        "O slug deve ter entre 2 e 48 caracteres, usando apenas letras minusculas, numeros e hifens internos.",
      suggested,
    }
  }

  return { valid: true, normalized: lower }
}

/**
 * Converts an arbitrary merchant store name (e.g. "Boutique Luanda & Co.")
 * into a clean, valid, non-reserved store slug.
 */
function slugifyStoreName(rawName) {
  const ascii = String(rawName ?? "")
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
function deriveUniqueStoreSlug(rawName, existingSlugs) {
  const taken = new Set(
    Array.from(existingSlugs ?? [], (s) => normalizeStoreSlug(s)).filter(Boolean)
  )
  const base = slugifyStoreName(rawName)
  if (!taken.has(base) && !RESERVED_STORE_SLUGS.has(base)) {
    return base
  }

  let counter = 2
  while (counter < 10000) {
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

module.exports = {
  STORE_SLUG_MIN_LENGTH,
  STORE_SLUG_MAX_LENGTH,
  STORE_SLUG_PATTERN,
  RESERVED_STORE_SLUGS,
  RESERVED_TENANT_SLUGS: RESERVED_STORE_SLUGS,
  STORE_NAME_MIN_LENGTH,
  STORE_NAME_MAX_LENGTH,
  normalizeStoreNameKey,
  normalizeStoreNameDisplay,
  hasUppercaseLetters,
  findDuplicateStoreName,
  normalizeStoreSlug,
  isReservedStoreSlug,
  isReservedTenantSlug,
  normalizeTenantSlug,
  isValidTenantSlug,
  validateStoreSlug,
  validateExplicitStoreSlug,
  slugifyStoreName,
  deriveUniqueStoreSlug,
}
