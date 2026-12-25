import assert from "node:assert/strict"
import test from "node:test"
import {
  RESERVED_STORE_SLUGS,
  STORE_SLUG_MAX_LENGTH,
  deriveUniqueStoreSlug,
  isReservedStoreSlug,
  normalizeTenantSlug,
  slugifyStoreName,
  validateExplicitStoreSlug,
  validateStoreSlug,
} from "../index.js"

const RESERVED_SLUG_SNAPSHOT = [
  ".well-known",
  "_next",
  "about",
  "account",
  "admin",
  "api",
  "app",
  "assets",
  "auth",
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
]

test("reserved slug list matches the frozen snapshot shared by both apps", () => {
  const sorted = Array.from(RESERVED_STORE_SLUGS).sort()
  assert.deepEqual(sorted, RESERVED_SLUG_SNAPSHOT)
  assert.equal(new Set(RESERVED_SLUG_SNAPSHOT).size, RESERVED_SLUG_SNAPSHOT.length)
})

test("every reserved slug is rejected as a lookup and as an explicit slug", () => {
  for (const slug of RESERVED_STORE_SLUGS) {
    assert.equal(isReservedStoreSlug(slug), true)
    assert.equal(normalizeTenantSlug(slug), null)
    const explicit = validateExplicitStoreSlug(slug)
    assert.equal(explicit.valid, false)
    assert.equal(validateStoreSlug(slug).valid, false)
  }
})

test("slugifyStoreName produces valid, non-reserved slugs including fallbacks", () => {
  assert.equal(slugifyStoreName("CapShop"), "capshop")
  assert.equal(slugifyStoreName("Mar Azul Studio"), "mar-azul-studio")
  assert.equal(slugifyStoreName("MyShop"), "loja-myshop")
  assert.equal(slugifyStoreName("  "), "loja-01")
  assert.equal(slugifyStoreName("Store"), "loja-store")
  assert.equal(slugifyStoreName("a"), "loja-a")
  assert.equal(slugifyStoreName("x".repeat(80)).length, STORE_SLUG_MAX_LENGTH)
})

test("deriveUniqueStoreSlug appends suffixes while respecting limits and reserved names", () => {
  assert.equal(deriveUniqueStoreSlug("CapShop", []), "capshop")
  assert.equal(deriveUniqueStoreSlug("CapShop", ["capshop"]), "capshop-2")
  assert.equal(
    deriveUniqueStoreSlug("CapShop", ["capshop", "capshop-2"]),
    "capshop-3"
  )
  const longBase = slugifyStoreName("Boutique Com Um Nome Muito Comprido Para Testar O Limite")
  const uniqueLong = deriveUniqueStoreSlug(longBase, [longBase])
  assert.ok(uniqueLong.length <= STORE_SLUG_MAX_LENGTH)
  assert.ok(uniqueLong.endsWith("-2"))
  assert.equal(validateStoreSlug(uniqueLong).valid, true)
})

test("validateExplicitStoreSlug rejects uppercase and suggests a lowercase slug", () => {
  const upper = validateExplicitStoreSlug("CapShop")
  assert.equal(upper.valid, false)
  if (!upper.valid) {
    assert.equal(upper.code, "uppercase_not_allowed")
    assert.equal(upper.suggested, "capshop")
  }
  assert.deepEqual(validateExplicitStoreSlug("capshop"), {
    valid: true,
    normalized: "capshop",
  })
  const invalid = validateExplicitStoreSlug("loja_com_underscores")
  assert.equal(invalid.valid, false)
  if (!invalid.valid) {
    assert.equal(invalid.code, "invalid_format")
  }
})
