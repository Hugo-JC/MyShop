import type {
  ElementStyleMap,
  SectionInstance,
} from "@lib/theme-engine/contracts"
import { readCatalogContent } from "@lib/theme-engine/elements"
import { listProducts } from "@lib/data/products"
import { HttpTypes } from "@medusajs/types"
import ProductRail from "@modules/home/components/featured-products/product-rail"

export default async function FeaturedProducts({
  collections,
  region,
  maxCollections = 3,
  sections,
  elements,
}: {
  collections: HttpTypes.StoreCollection[]
  region: HttpTypes.StoreRegion
  maxCollections?: number
  sections?: SectionInstance[]
  elements?: ElementStyleMap
}) {
  let products: HttpTypes.StoreProduct[] = []
  try {
    const res = await listProducts({
      regionId: region.id,
      queryParams: {
        limit: 8,
      },
    })
    products = res.response.products
  } catch (error) {
    console.warn("[MyShop] Failed to load featured products:", error)
    return null
  }

  if (products.length === 0) {
    return null
  }

  const content = readCatalogContent(sections)
  const quickCollections = collections
    .slice(0, maxCollections)
    .map((c) => ({
      id: c.id,
      title: c.title,
      handle: c.handle,
    }))

  return (
    <li id="featured-products" className="scroll-mt-24">
      <ProductRail
        eyebrow={content.eyebrow}
        title={content.title}
        subtitle={content.subtitle}
        ctaLabel={content.ctaLabel}
        href="/mystore"
        collections={quickCollections}
        products={products}
        region={region}
        layout="grid-3"
        columns={content.columns}
        maxItems={content.maxProducts}
        elements={elements}
        priority
      />
    </li>
  )
}
