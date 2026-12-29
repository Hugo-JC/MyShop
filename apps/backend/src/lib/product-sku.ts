const SKU_SCOPE_MARKER = "--ms-"
const MAX_SKU_LENGTH = 80

export type SkuVariantSnapshot = {
  id?: string | null
  sku?: string | null
  metadata?: Record<string, unknown> | null
  storeId?: string | null
  salesChannelIds?: string[]
}

export type ResolvedStoreSku =
  | {
      ok: true
      dbSku: string
      displaySku: string
      scoped: boolean
    }
  | {
      ok: false
      message: string
    }

function sanitizeSkuToken(raw?: string | null, maxLen = 20): string {
  if (!raw || typeof raw !== "string") return "store"
  const clean = raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, maxLen)
    .replace(/-+$/g, "")
  return clean || "store"
}

export function normalizeSku(raw?: string | null): string {
  if (!raw || typeof raw !== "string") return ""
  return raw.trim()
}

/**
 * Extracts the merchant-facing SKU, hiding any internal `--ms-<store>` suffix
 * that was added solely to satisfy Medusa's global unique DB index on SKU.
 */
export function getDisplaySku(
  rawSku?: string | null,
  metadata?: Record<string, unknown> | null
): string {
  const metaSku =
    metadata && typeof metadata.myshop_sku === "string"
      ? metadata.myshop_sku.trim()
      : ""
  if (metaSku) return metaSku

  const trimmed = normalizeSku(rawSku)
  if (!trimmed) return ""

  const markerIdx = trimmed.indexOf(SKU_SCOPE_MARKER)
  if (markerIdx > 0) {
    return trimmed.slice(0, markerIdx)
  }
  return trimmed
}

function variantBelongsToStore(
  variant: SkuVariantSnapshot,
  storeId: string,
  salesChannelId?: string | null
): boolean {
  if (variant.storeId && variant.storeId === storeId) return true
  if (
    variant.metadata &&
    typeof variant.metadata.myshop_store_id === "string" &&
    variant.metadata.myshop_store_id === storeId
  ) {
    return true
  }
  if (
    salesChannelId &&
    Array.isArray(variant.salesChannelIds) &&
    variant.salesChannelIds.includes(salesChannelId)
  ) {
    return true
  }
  return false
}

/**
 * Resolves a globally unique DB SKU while keeping SKU uniqueness strictly
 * scoped to each store:
 * - Duplicate SKU inside the SAME store -> rejected clearly.
 * - SKU unused globally -> kept verbatim.
 * - SKU already used by ANOTHER store -> saved with deterministic `--ms-<store>`
 *   suffix while preserving the exact merchant SKU in `metadata.myshop_sku`.
 */
export function resolveUniqueStoreSku(input: {
  desiredSku?: string | null
  storeId: string
  storeSlug?: string | null
  salesChannelId?: string | null
  excludeVariantId?: string | null
  existingVariants: SkuVariantSnapshot[]
}): ResolvedStoreSku {
  const normalized = normalizeSku(input.desiredSku)
  if (!normalized) {
    return { ok: true, dbSku: "", displaySku: "", scoped: false }
  }

  const wantedLower = normalized.toLowerCase()
  const dbTakenLower = new Set<string>()

  for (const variant of input.existingVariants) {
    if (input.excludeVariantId && variant.id === input.excludeVariantId) {
      continue
    }
    const dbSku = normalizeSku(variant.sku)
    if (dbSku) {
      dbTakenLower.add(dbSku.toLowerCase())
    }
    const logicalSku = getDisplaySku(variant.sku, variant.metadata).toLowerCase()
    if (
      logicalSku &&
      logicalSku === wantedLower &&
      variantBelongsToStore(variant, input.storeId, input.salesChannelId)
    ) {
      return {
        ok: false,
        message: `O SKU '${normalized}' já está em uso nesta loja.`,
      }
    }
  }

  if (!dbTakenLower.has(wantedLower)) {
    return {
      ok: true,
      dbSku: normalized,
      displaySku: normalized,
      scoped: false,
    }
  }

  const token = sanitizeSkuToken(input.storeSlug || input.storeId.slice(-8), 18)
  const suffix = `${SKU_SCOPE_MARKER}${token}`
  const maxBaseLen = Math.max(4, MAX_SKU_LENGTH - suffix.length)
  const candidate = `${normalized.slice(0, maxBaseLen)}${suffix}`

  if (!dbTakenLower.has(candidate.toLowerCase())) {
    return {
      ok: true,
      dbSku: candidate,
      displaySku: normalized,
      scoped: true,
    }
  }

  for (let i = 2; i <= 999; i += 1) {
    const numSuffix = `${SKU_SCOPE_MARKER}${token}-${i}`
    const baseLen = Math.max(4, MAX_SKU_LENGTH - numSuffix.length)
    const numbered = `${normalized.slice(0, baseLen)}${numSuffix}`
    if (!dbTakenLower.has(numbered.toLowerCase())) {
      return {
        ok: true,
        dbSku: numbered,
        displaySku: normalized,
        scoped: true,
      }
    }
  }

  const fallbackSuffix = `${SKU_SCOPE_MARKER}${Date.now().toString(36)}`
  const fallbackBaseLen = Math.max(4, MAX_SKU_LENGTH - fallbackSuffix.length)
  return {
    ok: true,
    dbSku: `${normalized.slice(0, fallbackBaseLen)}${fallbackSuffix}`,
    displaySku: normalized,
    scoped: true,
  }
}

/**
 * Rewrites internal scoped SKUs on a serialized product or variant payload
 * back to the clean merchant-facing SKU before sending JSON responses.
 */
export function maskVariantSkuInPlace<T>(variant: T): T {
  if (!variant || typeof variant !== "object") return variant
  const record = variant as Record<string, unknown>
  if (typeof record.sku !== "string") return variant
  const meta =
    record.metadata && typeof record.metadata === "object"
      ? (record.metadata as Record<string, unknown>)
      : null
  const display = getDisplaySku(record.sku, meta)
  if (display && display !== record.sku) {
    record.sku = display
  }
  return variant
}

export function maskProductSkusInPayload<T>(payload: T): T {
  if (!payload || typeof payload !== "object") return payload
  const root = payload as Record<string, unknown>

  const maskProduct = (product: unknown) => {
    if (!product || typeof product !== "object") return
    const variants = (product as Record<string, unknown>).variants
    if (Array.isArray(variants)) {
      for (const variant of variants) {
        maskVariantSkuInPlace(variant)
      }
    }
  }

  if (root.product) maskProduct(root.product)
  if (Array.isArray(root.products)) {
    for (const product of root.products) {
      maskProduct(product)
    }
  }
  if (root.variant) maskVariantSkuInPlace(root.variant)
  if (Array.isArray(root.variants)) {
    for (const variant of root.variants) {
      maskVariantSkuInPlace(variant)
    }
  }
  return payload
}
