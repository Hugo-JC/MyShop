import { getProductPrice } from "@lib/util/get-product-price"
import type { StudioCatalog } from "@modules/theme-studio/lib/types"
import { listCollections } from "./collections"
import { listProducts } from "./products"

/**
 * Loads the real catalogue of the selected store so the Theme Studio preview
 * shows the same products, prices and imagery as the live storefront.
 */
export async function loadStudioCatalog({
  tenantSlug,
  countryCode,
  limit = 8,
}: {
  tenantSlug?: string | null
  countryCode: string
  limit?: number
}): Promise<StudioCatalog> {
  const slug = tenantSlug ?? null

  const [productsResult, collectionsResult] = await Promise.all([
    listProducts({
      countryCode,
      tenantSlug: slug ?? undefined,
      queryParams: { limit },
    }).catch(() => null),
    listCollections({ fields: "id,handle,title" }).catch(() => null),
  ])

  const products = (productsResult?.response.products ?? []).map((product) => {
    let price: string | null = null
    let originalPrice: string | null = null
    let isSale = false
    try {
      const { cheapestPrice } = getProductPrice({ product })
      if (cheapestPrice) {
        price = cheapestPrice.calculated_price
        originalPrice =
          cheapestPrice.price_type === "sale"
            ? cheapestPrice.original_price
            : null
        isSale = cheapestPrice.price_type === "sale"
      }
    } catch {
      // Products without calculated prices still render a card without price.
    }

    const image = product.thumbnail || product.images?.[0]?.url || null
    const eyebrow =
      product.categories?.[0]?.name ||
      product.collection?.title ||
      product.tags?.[0]?.value ||
      null

    return {
      id: product.id,
      handle: product.handle ?? "",
      title: product.title ?? "Produto",
      eyebrow,
      image,
      price,
      originalPrice,
      isSale,
    }
  })

  return {
    tenantSlug: slug,
    products,
    collections: (collectionsResult?.collections ?? [])
      .slice(0, 8)
      .map((collection) => ({
        id: collection.id,
        handle: collection.handle ?? "",
        title: collection.title ?? "",
      })),
    total: productsResult?.response.count ?? products.length,
    failed: !productsResult,
  }
}
