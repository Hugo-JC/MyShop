import { getDisplaySku } from "./product-sku"

export type CatalogSortOption =
  | "created_at:desc"
  | "created_at:asc"
  | "title:asc"
  | "title:desc"
  | "price:asc"
  | "price:desc"

export type CatalogCacheKeyInput = {
  version: number
  storeId?: string | null
  salesChannelId?: string | null
  regionId?: string | null
  currencyCode?: string | null
  categoryIds?: string[]
  tagIds?: string[]
  q?: string | null
  sort: CatalogSortOption
  limit: number
  offset: number
}

export type CatalogVariantRow = {
  id: string
  title?: string | null
  sku?: string | null
  calculated_price?: {
    calculated_amount?: number | null
    original_amount?: number | null
    currency_code?: string | null
  } | null
}

export type CatalogProductSummary = {
  id: string
  title: string
  subtitle: string | null
  handle: string
  thumbnail: string | null
  status: string | null
  created_at: string | Date | null
  categories: { id: string; name: string; handle: string | null }[]
  tags: { id: string; value: string }[]
  min_price: number | null
  max_price: number | null
  original_price: number | null
  on_sale: boolean
  currency_code: string | null
  variants: {
    id: string
    title: string | null
    sku: string | null
    calculated_price: {
      calculated_amount: number | null
      original_amount: number | null
      currency_code: string | null
    } | null
  }[]
}

export function clampPagination(
  limit?: number,
  offset?: number,
  maxLimit = 100,
  defaultLimit = 20
): { limit: number; offset: number } {
  const safeLimit =
    typeof limit === "number" && Number.isFinite(limit)
      ? Math.min(Math.max(Math.trunc(limit), 1), maxLimit)
      : defaultLimit
  const safeOffset =
    typeof offset === "number" && Number.isFinite(offset)
      ? Math.max(Math.trunc(offset), 0)
      : 0

  return { limit: safeLimit, offset: safeOffset }
}

function normalizeIdList(ids?: string[]): string {
  if (!ids || ids.length === 0) {
    return "all"
  }
  const unique = Array.from(
    new Set(ids.map((id) => id.trim()).filter(Boolean))
  ).sort()
  return unique.length > 0 ? unique.join(",") : "all"
}

export function buildCatalogCacheKey(input: CatalogCacheKeyInput): string {
  const storePart = input.storeId?.trim() || "global"
  const channelPart = input.salesChannelId?.trim() || "default"
  const regionPart = input.regionId?.trim() || "none"
  const currencyPart = input.currencyCode?.trim().toLowerCase() || "none"
  const categoryPart = normalizeIdList(input.categoryIds)
  const tagPart = normalizeIdList(input.tagIds)
  const queryPart = input.q?.trim().toLowerCase() || "none"

  return [
    "ms:v1:catalog",
    `v${input.version}`,
    storePart,
    channelPart,
    regionPart,
    currencyPart,
    categoryPart,
    tagPart,
    encodeURIComponent(queryPart),
    input.sort,
    String(input.limit),
    String(input.offset),
  ].join(":")
}

export function summarizeProductRow(
  row: {
    id: string
    title?: string | null
    subtitle?: string | null
    handle?: string | null
    thumbnail?: string | null
    status?: string | null
    created_at?: string | Date | null
    categories?:
      | ({ id?: string | null; name?: string | null; handle?: string | null } | null)[]
      | null
    tags?: ({ id?: string | null; value?: string | null } | null)[] | null
    variants?: (CatalogVariantRow | null)[] | null
  },
  fallbackCurrency: string | null
): CatalogProductSummary {
  const variants = (row.variants ?? [])
    .filter((variant): variant is CatalogVariantRow => Boolean(variant?.id))
    .map((variant) => {
      const calc = variant.calculated_price
      const calcAmount =
        typeof calc?.calculated_amount === "number"
          ? calc.calculated_amount
          : null
      const origAmount =
        typeof calc?.original_amount === "number"
          ? calc.original_amount
          : calcAmount

      return {
        id: variant.id,
        title: variant.title ?? null,
        sku: variant.sku ? getDisplaySku(variant.sku) : null,
        calculated_price:
          calcAmount !== null
            ? {
                calculated_amount: calcAmount,
                original_amount: origAmount,
                currency_code:
                  calc?.currency_code ?? fallbackCurrency ?? null,
              }
            : null,
      }
    })

  let minPrice: number | null = null
  let maxPrice: number | null = null
  let cheapestOriginal: number | null = null
  let resolvedCurrency: string | null = fallbackCurrency

  for (const variant of variants) {
    const price = variant.calculated_price
    if (!price || typeof price.calculated_amount !== "number") {
      continue
    }
    const amount = price.calculated_amount
    const original =
      typeof price.original_amount === "number" ? price.original_amount : amount

    if (minPrice === null || amount < minPrice) {
      minPrice = amount
      cheapestOriginal = original
      resolvedCurrency = price.currency_code ?? resolvedCurrency
    }
    if (maxPrice === null || amount > maxPrice) {
      maxPrice = amount
    }
  }

  return {
    id: row.id,
    title: row.title ?? "",
    subtitle: row.subtitle ?? null,
    handle: row.handle ?? "",
    thumbnail: row.thumbnail ?? null,
    status: row.status ?? null,
    created_at: row.created_at ?? null,
    categories: (row.categories ?? [])
      .filter(
        (cat): cat is { id: string; name: string; handle?: string | null } =>
          Boolean(cat?.id && cat?.name)
      )
      .map((cat) => ({
        id: cat.id,
        name: cat.name,
        handle: cat.handle ?? null,
      })),
    tags: (row.tags ?? [])
      .filter(
        (tag): tag is { id: string; value: string } =>
          Boolean(tag?.id && tag?.value)
      )
      .map((tag) => ({
        id: tag.id,
        value: tag.value,
      })),
    min_price: minPrice,
    max_price: maxPrice,
    original_price: cheapestOriginal,
    on_sale:
      minPrice !== null &&
      cheapestOriginal !== null &&
      cheapestOriginal > minPrice,
    currency_code: resolvedCurrency,
    variants,
  }
}

export function sortCatalogSummaries(
  items: CatalogProductSummary[],
  sort: CatalogSortOption
): CatalogProductSummary[] {
  const copy = [...items]

  if (sort === "price:asc" || sort === "price:desc") {
    const dir = sort === "price:asc" ? 1 : -1
    copy.sort((a, b) => {
      const aPrice = a.min_price
      const bPrice = b.min_price
      if (aPrice === null && bPrice === null) {
        return a.title.localeCompare(b.title)
      }
      if (aPrice === null) return 1
      if (bPrice === null) return -1
      if (aPrice !== bPrice) {
        return (aPrice - bPrice) * dir
      }
      return a.title.localeCompare(b.title)
    })
    return copy
  }

  if (sort === "title:asc" || sort === "title:desc") {
    const dir = sort === "title:asc" ? 1 : -1
    copy.sort((a, b) => a.title.localeCompare(b.title) * dir)
    return copy
  }

  const dir = sort === "created_at:asc" ? 1 : -1
  copy.sort((a, b) => {
    const aTime = a.created_at ? new Date(a.created_at).getTime() : 0
    const bTime = b.created_at ? new Date(b.created_at).getTime() : 0
    return (aTime - bTime) * dir
  })
  return copy
}
