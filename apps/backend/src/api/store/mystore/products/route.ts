import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  ContainerRegistrationKeys,
  MedusaError,
  QueryContext,
} from "@medusajs/framework/utils"
import {
  getCachedJson,
  getOrLoadCachedJson,
  getStoreCatalogVersion,
  setCachedJson,
} from "../../../../lib/cache"
import {
  computeWeakEtag,
  matchesIfNoneMatch,
} from "../../../../lib/cache-headers"
import {
  buildCatalogCacheKey,
  CatalogProductSummary,
  CatalogSortOption,
  clampPagination,
  sortCatalogSummaries,
  summarizeProductRow,
} from "../../../../lib/catalog-cache"
import {
  resolveRequestTenant,
  TenantScopedRequest,
} from "../../../../lib/tenant-guard"
import { resolveTenantBySlug } from "../../../../lib/tenant-resolution"
import { MYSHOP_MODULE } from "../../../../modules/myshop"
import MyshopModuleService from "../../../../modules/myshop/service"
import { ListStoreProductsQuerySchema } from "../middlewares"

const CATALOG_CACHE_TTL_SECONDS = 60
const REGION_CURRENCY_TTL_SECONDS = 300
const PRICE_SORT_SCAN_WINDOW = 250

function isExclusiveToSalesChannel(
  row: unknown,
  salesChannelId: string
): boolean {
  const channels = (row as {
    sales_channels?: Array<{ id?: string | null }> | null
  })?.sales_channels
  return (
    Array.isArray(channels) &&
    channels.length === 1 &&
    channels[0]?.id === salesChannelId
  )
}

const BASE_PRODUCT_FIELDS = [
  "id",
  "title",
  "subtitle",
  "handle",
  "thumbnail",
  "sales_channels.id",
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

  const publishableChannelId =
    (
      req as {
        publishable_key_context?: { sales_channel_ids?: string[] }
      }
    ).publishable_key_context?.sales_channel_ids?.[0] ?? null

  let tenant = (req as TenantScopedRequest).myshop_tenant ?? null
  if (!tenant && validated.tenant) {
    const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
    const resolved = await resolveTenantBySlug(myshopService, validated.tenant, {
      scope: req.scope,
    })
    if (!resolved.ok) {
      throw new MedusaError(
        resolved.status === "suspended"
          ? MedusaError.Types.NOT_ALLOWED
          : MedusaError.Types.NOT_FOUND,
        resolved.message
      )
    }
    tenant = resolved.store
  } else if (!tenant) {
    tenant = await resolveRequestTenant(req)
  }

  if (!tenant) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Loja ativa obrigatoria para consultar o catalogo."
    )
  }

  if (
    tenant.sales_channel_id &&
    validated.sales_channel_id &&
    validated.sales_channel_id !== tenant.sales_channel_id
  ) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Canal de vendas nao pertence ao tenant ativo."
    )
  }

  const salesChannelId = tenant.sales_channel_id || validated.sales_channel_id || null
  if (!salesChannelId) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      `A loja '${tenant.slug}' nao possui canal de vendas configurado.`
    )
  }

  if (publishableChannelId && publishableChannelId !== salesChannelId) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Chave publica nao pertence ao canal de vendas desta loja."
    )
  }

  const tenantFromHeader = Boolean(
    req.headers["x-myshop-tenant"] || req.headers["x-mystore-tenant"]
  )
  const cacheControl = tenantFromHeader
    ? "private, max-age=30"
    : "public, max-age=30, stale-while-revalidate=60"

  let currencyCode = validated.currency_code
    ? validated.currency_code.toLowerCase()
    : null
  if (!currencyCode && regionId) {
    currencyCode = await resolveRegionCurrency(req, regionId)
  }

  const version = await getStoreCatalogVersion(tenant.id)
  const cacheKey = buildCatalogCacheKey({
    version,
    storeId: tenant?.id ?? null,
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

  type CatalogResponsePayload = {
    products: CatalogProductSummary[]
    count: number
    limit: number
    offset: number
    currency_code: string | null
    region_id: string | null
  }

  const { value: payload, cacheStatus } =
    await getOrLoadCachedJson<CatalogResponsePayload>(
      cacheKey,
      CATALOG_CACHE_TTL_SECONDS,
      async () => {
        const filters: Record<string, unknown> = {
          status: "published",
        }
        if (validated.q) {
          const escapedQuery = validated.q.replace(/[\\%_]/g, "\\$&")
          filters.title = { $ilike: `%${escapedQuery}%` }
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
          const { data } = await query.graph({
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

          const mapped = (data ?? [])
            .filter((row) => isExclusiveToSalesChannel(row, salesChannelId))
            .map((row) => summarizeProductRow(row, currencyCode))
          const sorted = sortCatalogSummaries(mapped, sort)
          summarized = sorted.slice(offset, offset + limit)
          totalCount = mapped.length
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

          const rawRows = data ?? []
          const exclusiveRows = rawRows.filter((row) =>
            isExclusiveToSalesChannel(row, salesChannelId)
          )
          const excludedDelta = rawRows.length - exclusiveRows.length
          summarized = exclusiveRows.map((row) =>
            summarizeProductRow(row, currencyCode)
          )
          totalCount =
            typeof metadata?.count === "number"
              ? Math.max(summarized.length, metadata.count - excludedDelta)
              : summarized.length
        }

        return {
          products: summarized,
          count: totalCount,
          limit,
          offset,
          currency_code: currencyCode,
          region_id: regionId,
        }
      }
    )

  const etag = computeWeakEtag([
    tenant.id,
    version,
    payload.count,
    payload.limit,
    payload.offset,
    payload.currency_code ?? "",
    payload.products.map((p) => `${p.id}:${p.min_price ?? ""}`).join(","),
  ])

  res.setHeader("Vary", "Host, x-myshop-tenant, x-mystore-tenant")
  res.setHeader("Cache-Control", cacheControl)
  res.setHeader("X-Cache", cacheStatus)
  res.setHeader("ETag", etag)

  if (matchesIfNoneMatch(req.headers["if-none-match"], etag)) {
    return res.status(304).end()
  }

  return res.status(200).json(payload)
}
