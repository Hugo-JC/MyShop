import { validateStoreSlug } from "./tenant-slug"

export const TENANT_DIRECTORY_CACHE_KEY = "mystore:store:directory"
export const TENANT_DIRECTORY_CACHE_TTL_SECONDS = 60
export const LEGACY_PUBLIC_DIRECTORY_CACHE_KEY = "myshop:store:public-directory"

export const PUBLIC_DIRECTORY_CACHE_KEYS = [
  TENANT_DIRECTORY_CACHE_KEY,
  LEGACY_PUBLIC_DIRECTORY_CACHE_KEY,
] as const

export type PublicDirectoryStore = {
  slug: string
  default_country_code: string
}

export type PublicDirectoryPayload = {
  stores: PublicDirectoryStore[]
  count: number
}

export type PublicDirectoryRow = {
  slug?: string | null
  default_country_code?: string | null
}

/**
 * Builds the public tenant directory: active stores only, with valid,
 * non-reserved slugs and no internal identifiers.
 */
export function buildPublicDirectory(
  rows: Iterable<PublicDirectoryRow>
): PublicDirectoryPayload {
  const seen = new Set<string>()
  const stores: PublicDirectoryStore[] = []

  for (const row of rows) {
    const validation = validateStoreSlug(row.slug ?? "")
    if (!validation.valid || seen.has(validation.normalized)) {
      continue
    }
    seen.add(validation.normalized)

    const rawCountry = (row.default_country_code || "dk").trim().toLowerCase()
    stores.push({
      slug: validation.normalized,
      default_country_code: /^[a-z]{2}$/.test(rawCountry) ? rawCountry : "dk",
    })
  }

  return { stores, count: stores.length }
}
