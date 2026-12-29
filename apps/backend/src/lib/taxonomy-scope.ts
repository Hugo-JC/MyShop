import { slugifyProductHandle } from "./product-handle"

const TAXONOMY_SCOPE_MARKER = "--ms-"
const MAX_TAXONOMY_VALUE_LENGTH = 80

export type TaxonomyRowLike = {
  id?: string | null
  metadata?: Record<string, unknown> | null
  handle?: string | null
  value?: string | null
  products?: Array<{ id?: string | null } | null> | null
}

function sanitizeToken(raw?: string | null, maxLen = 20): string {
  return (slugifyProductHandle(raw) || "store").slice(0, maxLen).replace(/-+$/g, "") || "store"
}

/**
 * Pure ownership check for a taxonomy record (tag, type, collection, category).
 * - Explicit `metadata.myshop_store_id` always wins.
 * - Legacy rows without metadata are owned only when all linked products belong
 *   to `storeProductIds` (and at least one product is linked).
 * - Empty/orphan rows with no metadata are NEVER leaked across stores.
 */
export function isTaxonomyOwnedByStore(
  record: TaxonomyRowLike | null | undefined,
  storeId: string,
  storeProductIds: Set<string>
): boolean {
  if (!record?.id || !storeId) return false

  const metaStoreId =
    record.metadata && typeof record.metadata.myshop_store_id === "string"
      ? record.metadata.myshop_store_id.trim()
      : ""

  if (metaStoreId) {
    return metaStoreId === storeId
  }

  const productIds = (record.products ?? [])
    .map((p) => p?.id)
    .filter((id): id is string => Boolean(id))

  if (productIds.length === 0) {
    return false
  }

  return productIds.every((pid) => storeProductIds.has(pid))
}

/**
 * Stamps store ownership metadata onto a mutable request body payload without
 * allowing callers to override `myshop_store_id` / `myshop_store_slug`.
 */
export function stampStoreMetadata(
  target: Record<string, unknown>,
  store: { id: string; slug: string }
): void {
  const existing =
    target.metadata && typeof target.metadata === "object"
      ? (target.metadata as Record<string, unknown>)
      : {}
  target.metadata = {
    ...existing,
    myshop_store_id: store.id,
    myshop_store_slug: store.slug,
  }
}

/**
 * Picks a globally unique collection/category handle scoped to a store so
 * two stores can both create "Nova Colecao" / "Vestuario" without colliding.
 */
export function pickUniqueTaxonomyHandle(input: {
  desiredHandle?: string | null
  label?: string | null
  storeSlug?: string | null
  existingHandles: string[]
}): string {
  const taken = new Set(
    input.existingHandles
      .map((h) => h?.trim().toLowerCase())
      .filter((h): h is string => Boolean(h))
  )

  const base =
    slugifyProductHandle(input.desiredHandle) ||
    slugifyProductHandle(input.label) ||
    "item"

  if (!taken.has(base)) {
    return base
  }

  const slugPart = slugifyProductHandle(input.storeSlug)
  if (slugPart) {
    const scoped = `${base}-${slugPart}`.slice(0, 96).replace(/-+$/g, "")
    if (!taken.has(scoped)) return scoped
    for (let i = 2; i <= 999; i += 1) {
      const suffix = `-${slugPart}-${i}`
      const candidate = `${base.slice(0, Math.max(6, 96 - suffix.length))}${suffix}`
      if (!taken.has(candidate)) return candidate
    }
  }

  for (let i = 2; i <= 999; i += 1) {
    const suffix = `-${i}`
    const candidate = `${base.slice(0, Math.max(6, 96 - suffix.length))}${suffix}`
    if (!taken.has(candidate)) return candidate
  }

  return `${base.slice(0, 80)}-${Date.now().toString(36)}`
}

/**
 * Extracts the merchant-facing tag/type value, hiding any internal `--ms-<store>`
 * suffix added solely to satisfy Medusa's global unique DB index on `value`.
 */
export function getDisplayTaxonomyValue(
  rawValue?: string | null,
  metadata?: Record<string, unknown> | null
): string {
  const metaVal =
    metadata && typeof metadata.myshop_value === "string"
      ? metadata.myshop_value.trim()
      : ""
  if (metaVal) return metaVal

  const trimmed = typeof rawValue === "string" ? rawValue.trim() : ""
  if (!trimmed) return ""

  const markerIdx = trimmed.indexOf(TAXONOMY_SCOPE_MARKER)
  if (markerIdx > 0) {
    return trimmed.slice(0, markerIdx)
  }
  return trimmed
}

/**
 * Resolves a globally unique DB `value` for product tags and product types
 * while keeping values independent per store.
 */
export function resolveUniqueTaxonomyValue(input: {
  desiredValue: string
  storeId: string
  storeSlug?: string | null
  existingRows: Array<{
    id?: string | null
    value?: string | null
    metadata?: Record<string, unknown> | null
  }>
  excludeId?: string | null
}): { ok: true; dbValue: string; displayValue: string; scoped: boolean } | { ok: false; message: string } {
  const normalized = input.desiredValue.trim()
  if (!normalized) {
    return { ok: false, message: "O valor nao pode estar vazio." }
  }
  const wantedLower = normalized.toLowerCase()
  const takenLower = new Set<string>()

  for (const row of input.existingRows) {
    if (input.excludeId && row.id === input.excludeId) continue
    const raw = typeof row.value === "string" ? row.value.trim() : ""
    if (raw) takenLower.add(raw.toLowerCase())

    const metaStoreId =
      row.metadata && typeof row.metadata.myshop_store_id === "string"
        ? row.metadata.myshop_store_id.trim()
        : ""
    if (metaStoreId === input.storeId) {
      const display = getDisplayTaxonomyValue(row.value, row.metadata).toLowerCase()
      if (display === wantedLower) {
        return {
          ok: false,
          message: `O valor '${normalized}' ja existe nesta loja.`,
        }
      }
    }
  }

  if (!takenLower.has(wantedLower)) {
    return { ok: true, dbValue: normalized, displayValue: normalized, scoped: false }
  }

  const token = sanitizeToken(input.storeSlug || input.storeId.slice(-8), 18)
  const suffix = `${TAXONOMY_SCOPE_MARKER}${token}`
  const baseLen = Math.max(4, MAX_TAXONOMY_VALUE_LENGTH - suffix.length)
  const candidate = `${normalized.slice(0, baseLen)}${suffix}`
  if (!takenLower.has(candidate.toLowerCase())) {
    return { ok: true, dbValue: candidate, displayValue: normalized, scoped: true }
  }

  for (let i = 2; i <= 999; i += 1) {
    const numSuffix = `${TAXONOMY_SCOPE_MARKER}${token}-${i}`
    const nBaseLen = Math.max(4, MAX_TAXONOMY_VALUE_LENGTH - numSuffix.length)
    const numbered = `${normalized.slice(0, nBaseLen)}${numSuffix}`
    if (!takenLower.has(numbered.toLowerCase())) {
      return { ok: true, dbValue: numbered, displayValue: normalized, scoped: true }
    }
  }

  const fallbackSuffix = `${TAXONOMY_SCOPE_MARKER}${Date.now().toString(36)}`
  const fBaseLen = Math.max(4, MAX_TAXONOMY_VALUE_LENGTH - fallbackSuffix.length)
  return {
    ok: true,
    dbValue: `${normalized.slice(0, fBaseLen)}${fallbackSuffix}`,
    displayValue: normalized,
    scoped: true,
  }
}

export function maskTaxonomyValuesInPayload<T>(payload: T): T {
  if (!payload || typeof payload !== "object") return payload
  const root = payload as Record<string, unknown>

  const maskItem = (item: unknown) => {
    if (!item || typeof item !== "object") return
    const rec = item as Record<string, unknown>
    if (typeof rec.value !== "string") return
    const meta =
      rec.metadata && typeof rec.metadata === "object"
        ? (rec.metadata as Record<string, unknown>)
        : null
    const display = getDisplayTaxonomyValue(rec.value, meta)
    if (display && display !== rec.value) {
      rec.value = display
    }
  }

  for (const key of ["product_tag", "product_type"]) {
    if (root[key]) maskItem(root[key])
  }
  for (const key of ["product_tags", "product_types"]) {
    if (Array.isArray(root[key])) {
      for (const item of root[key] as unknown[]) maskItem(item)
    }
  }
  return payload
}
