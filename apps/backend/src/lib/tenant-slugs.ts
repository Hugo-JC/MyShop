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

export function isValidTenantSlug(value: string): boolean {
  const normalized = value.trim().toLowerCase()
  return (
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(normalized) &&
    !RESERVED_TENANT_SLUGS.has(normalized)
  )
}
