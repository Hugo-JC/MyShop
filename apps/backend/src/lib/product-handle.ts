const MAX_HANDLE_LENGTH = 96

/**
 * Converts arbitrary user input into a URL-safe, lowercase product handle.
 */
export function slugifyProductHandle(raw?: string | null): string {
  if (!raw || typeof raw !== "string") {
    return ""
  }

  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_HANDLE_LENGTH)
    .replace(/-+$/g, "")
}

/**
 * Picks a globally unique product handle scoped to a store so identical product
 * titles across different stores (or after deleting/recreating a store) never collide.
 */
export function pickUniqueStoreHandle(input: {
  desiredHandle?: string | null
  title?: string | null
  storeSlug?: string | null
  existingHandles: string[]
}): string {
  const taken = new Set(
    input.existingHandles
      .map((handle) => handle?.trim().toLowerCase())
      .filter((handle): handle is string => Boolean(handle))
  )

  const base =
    slugifyProductHandle(input.desiredHandle) ||
    slugifyProductHandle(input.title) ||
    "produto"

  if (!taken.has(base)) {
    return base
  }

  const slugPart = slugifyProductHandle(input.storeSlug)
  if (slugPart) {
    const storeScoped = `${base}-${slugPart}`.slice(0, MAX_HANDLE_LENGTH).replace(/-+$/g, "")
    if (!taken.has(storeScoped)) {
      return storeScoped
    }
    for (let i = 2; i <= 999; i += 1) {
      const suffix = `-${slugPart}-${i}`
      const candidate = `${base.slice(0, Math.max(8, MAX_HANDLE_LENGTH - suffix.length))}${suffix}`
      if (!taken.has(candidate)) {
        return candidate
      }
    }
  }

  for (let i = 2; i <= 999; i += 1) {
    const suffix = `-${i}`
    const candidate = `${base.slice(0, Math.max(8, MAX_HANDLE_LENGTH - suffix.length))}${suffix}`
    if (!taken.has(candidate)) {
      return candidate
    }
  }

  const fallbackSuffix = `-${Date.now().toString(36)}`
  return `${base.slice(0, Math.max(8, MAX_HANDLE_LENGTH - fallbackSuffix.length))}${fallbackSuffix}`
}

function normalizeImageDedupKey(url: string): string {
  const trimmed = url.trim()
  if (!trimmed) return ""
  const withoutHash = trimmed.split("#")[0]
  return withoutHash
}

/**
 * Removes duplicate or blank image URLs while preserving the original order.
 */
export function dedupeImageUrls(urls?: Array<string | null | undefined> | null): string[] {
  if (!Array.isArray(urls) || urls.length === 0) {
    return []
  }

  const seen = new Set<string>()
  const result: string[] = []

  for (const raw of urls) {
    if (typeof raw !== "string") continue
    const trimmed = raw.trim()
    if (!trimmed) continue
    const key = normalizeImageDedupKey(trimmed)
    if (!key || seen.has(key)) continue
    seen.add(key)
    result.push(trimmed)
  }

  return result
}
