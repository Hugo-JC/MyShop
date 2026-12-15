import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  ContainerRegistrationKeys,
  MedusaError,
  QueryContext,
} from "@medusajs/framework/utils"
import {
  getCachedJson,
  getCacheNamespaceVersion,
  setCachedJson,
} from "../../../../lib/cache"
import {
  buildCatalogCacheKey,
  CatalogProductSummary,
  CatalogSortOption,
  clampPagination,
  sortCatalogSummaries,
  summarizeProductRow,
} from "../../../../lib/catalog-cache"
import { ListStoreProductsQuerySchema } from "../middlewares"
import { resolveTenantContext } from "../../../../lib/tenant-resolution"

const CATALOG_CACHE_TTL_SECONDS = 60
const REGION_CURRENCY_TTL_SECONDS = 300
const PRICE_SORT_SCAN_WINDOW = 250

const BASE_PRODUCT_FIELDS = [
  "id",
  "title",
  "subtitle",
  "handle",
  "thumbnail",
  "status",
  "created_at",
  "categories.id",
  "categories.name",
  "categories.handle",
  "tags.id",
  "tags.value",
  "variants.id",
  "variants.title",
  "variants.sku",
]

const PRICED_PRODUCT_FIELDS = [
  ...BASE_PRODUCT_FIELDS,
  "variants.calculated_price.calculated_amount",
  "variants.calculated_price.original_amount",
  "variants.calculated_price.currency_code",
]

function normalizeStringArray(
  value: string | string[] | undefined
): string[] | undefined {
  if (!value) {
    return undefined
  }
  const list = (Array.isArray(value) ? value : [value])
    .map((entry) => entry.trim())
    .filter(Boolean)
  return list.length > 0 ? Array.from(new Set(list)) : undefined
}

async function resolveRegionCurrency(
  req: MedusaRequest,
  regionId: string
): Promise<string | null> {
  const cacheKey = `mystore:region-currency:${regionId}`
  const cached = await getCachedJson<{ currency_code: string | null }>(cacheKey)
  if (cached) {
    return cached.currency_code
  }

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: regions } = await query.graph({
    entity: "region",
    fields: ["id", "currency_code"],
    filters: { id: regionId },
  })

  const currencyCode =
    (regions?.[0] as { currency_code?: string | null } | undefined)
      ?.currency_code ?? null

  await setCachedJson(
    cacheKey,
    { currency_code: currencyCode },
    REGION_CURRENCY_TTL_SECONDS
  )
  return currencyCode
}

export async function GET(
  req: MedusaRequest<unknown, ListStoreProductsQuerySchema>,
  res: MedusaResponse
) {
  const validated = req.validatedQuery || {}
  const { limit, offset } = clampPagination(
    validated.limit,
    validated.offset,
    100,
    24
  )
  const sort: CatalogSortOption = validated.sort ?? "created_at:desc"
  const categoryIds = normalizeStringArray(validated.category_id)
  const tagIds = normalizeStringArray(validated.tag_id)
  const regionId = validated.region_id ?? null
  const tenant = await resolveTenantContext(
    req.scope,
    validated.tenant,
    req.headers as Record<string, string | string[] | undefined>
  )
  if (!tenant.sales_channel_id) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Loja '${tenant.slug}' nao possui canal de vendas configurado`
    )
  }
  const salesChannelId = tenant.sales_channel_id

  let currencyCode = validated.currency_code
    ? validated.currency_code.toLowerCase()
    : null
  if (!currencyCode && regionId) {
    currencyCode = await resolveRegionCurrency(req, regionId)
  }

  const version = await getCacheNamespaceVersion("catalog")
  const cacheKey = buildCatalogCacheKey({
    version,
    salesChannelId,
    regionId,
    currencyCode,
    categoryIds,
    tagIds,
    q: validated.q ?? null,
    sort,
    limit,
    offset,
  })

  const cached = await getCachedJson<{
    products: CatalogProductSummary[]
    count: number
    limit: number
    offset: number
    currency_code: string | null
    region_id: string | null
  }>(cacheKey)

  if (cached) {
    res.setHeader(
      "Cache-Control",
      "public, max-age=30, stale-while-revalidate=60"
    )
    res.setHeader("X-Cache", "HIT")
    return res.status(200).json(cached)
  }

  const filters: Record<string, unknown> = {
    status: "published",
  }
  if (validated.q) {
    filters.title = { $ilike: `%${validated.q}%` }
  }
  if (salesChannelId) {
    filters.sales_channels = { id: salesChannelId }
  }
  if (categoryIds) {
    filters.categories = { id: categoryIds }
  }
  if (tagIds) {
    filters.tags = { id: tagIds }
  }

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const usePricing = Boolean(currencyCode)
  const fields = usePricing ? PRICED_PRODUCT_FIELDS : BASE_PRODUCT_FIELDS
  const context = usePricing
    ? {
        variants: {
          calculated_price: QueryContext({
            currency_code: currencyCode!,
            ...(regionId ? { region_id: regionId } : {}),
          }),
        },
      }
    : undefined

  const isPriceSort = sort === "price:asc" || sort === "price:desc"

  let summarized: CatalogProductSummary[] = []
  let totalCount = 0

  if (isPriceSort && usePricing) {
    const { data, metadata } = await query.graph({
      entity: "product",
      fields,
      filters,
      context,
      pagination: {
        skip: 0,
        take: PRICE_SORT_SCAN_WINDOW,
        order: { created_at: "DESC" },
      },
    })

    const mapped = (data ?? []).map((row) =>
      summarizeProductRow(row, currencyCode)
    )
    const sorted = sortCatalogSummaries(mapped, sort)
    summarized = sorted.slice(offset, offset + limit)
    totalCount =
      typeof metadata?.count === "number" ? metadata.count : mapped.length
  } else {
    const dbOrder: Record<string, "ASC" | "DESC"> =
      sort === "created_at:asc"
        ? { created_at: "ASC" }
        : sort === "title:asc"
          ? { title: "ASC" }
          : sort === "title:desc"
            ? { title: "DESC" }
            : { created_at: "DESC" }

    const { data, metadata } = await query.graph({
      entity: "product",
      fields,
      filters,
      context,
      pagination: {
        skip: offset,
        take: limit,
        order: dbOrder,
      },
    })

    summarized = (data ?? []).map((row) =>
      summarizeProductRow(row, currencyCode)
    )
    totalCount =
      typeof metadata?.count === "number" ? metadata.count : summarized.length
  }

  const payload = {
    products: summarized,
    count: totalCount,
    limit,
    offset,
    currency_code: currencyCode,
    region_id: regionId,
  }

  await setCachedJson(cacheKey, payload, CATALOG_CACHE_TTL_SECONDS)
  res.setHeader(
    "Cache-Control",
    "public, max-age=30, stale-while-revalidate=60"
  )
  res.setHeader("X-Cache", "MISS")
  return res.status(200).json(payload)
}
