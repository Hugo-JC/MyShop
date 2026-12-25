import { listProducts } from "@lib/data/products"
import { listRegions } from "@lib/data/regions"
import { getConfiguredTenantSlugs } from "@lib/tenant"
import { getTenantDirectory } from "@lib/tenant-directory"
import { getSiteOrigin, listCountryCodes } from "@lib/util/site"
import type { MetadataRoute } from "next"

async function listActiveTenantSlugs(): Promise<string[]> {
  const directory = await getTenantDirectory()
  const slugs = directory ? Array.from(directory.keys()) : []
  return slugs.length > 0 ? slugs : getConfiguredTenantSlugs()
}

const STATIC_PATHS = [
  "",
  "/mystore",
  "/shipping",
  "/returns",
  "/terms",
  "/privacy",
  "/contact",
]
const PAGE_SIZE = 100

type Page<T> = { items: T[]; count: number }

async function listAll<T>(fetchPage: (offset: number) => Promise<Page<T>>) {
  const all: T[] = []
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { items, count } = await fetchPage(offset)
    all.push(...items)
    if (offset + PAGE_SIZE >= count || !items.length) {
      return all
    }
  }
}

type Entry = {
  handle?: string | null
  updated_at?: string | Date | null
  categories?: { handle?: string | null }[] | null
  collection?: { handle?: string | null } | null
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [origin, regions, tenantSlugs] = await Promise.all([
    getSiteOrigin(),
    listRegions(),
    listActiveTenantSlugs(),
  ])

  const toEntries = (base: string, prefix: string, items: Entry[]) =>
    items
      .filter((item) => item.handle)
      .map((item) => ({
        url: `${base}/${prefix}/${item.handle}`,
        lastModified: item.updated_at ? new Date(item.updated_at) : undefined,
      }))

  const countryCodes = listCountryCodes(regions)
  const productCountry = countryCodes[0]
  const productsByTenant = await Promise.all(
    tenantSlugs.map(async (tenantSlug) => {
      if (!productCountry) {
        return {
          tenantSlug,
          products: [] as Entry[],
          categories: [] as Entry[],
          collections: [] as Entry[],
        }
      }

      const products = await listAll<Entry>(async (offset) => {
        const { response } = await listProducts({
          countryCode: productCountry,
          tenantSlug,
          queryParams: {
            fields: "handle,updated_at,categories.handle,collection.handle",
            limit: PAGE_SIZE,
            offset,
          },
        })
        return { items: response.products, count: response.count }
      })
      const categories = new Map<string, Entry>()
      const collections = new Map<string, Entry>()
      for (const product of products) {
        for (const category of product.categories ?? []) {
          if (category.handle) {
            categories.set(category.handle, category)
          }
        }
        if (product.collection?.handle) {
          collections.set(product.collection.handle, product.collection)
        }
      }
      return {
        tenantSlug,
        products,
        categories: Array.from(categories.values()),
        collections: Array.from(collections.values()),
      }
    })
  )

  return productsByTenant.flatMap(
    ({ tenantSlug, products, categories, collections }) =>
      countryCodes.flatMap((countryCode) => {
        const base = `${origin}/${tenantSlug}/${countryCode}`
        return [
          ...STATIC_PATHS.map((path) => ({ url: `${base}${path}` })),
          ...toEntries(base, "products", products),
          ...toEntries(base, "categories", categories),
          ...toEntries(base, "collections", collections),
        ]
      })
  )
}
