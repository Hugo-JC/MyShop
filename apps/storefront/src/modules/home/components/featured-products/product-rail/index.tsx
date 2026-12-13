import { listProducts } from "@lib/data/products"
import { HttpTypes } from "@medusajs/types"
import InteractiveLink from "@modules/common/components/interactive-link"
import { Heading } from "@modules/common/components/ui"
import ProductPreview from "@modules/products/components/product-preview"

export default async function ProductRail({
  collection,
  region,
  layout = "grid-2",
  priority = false,
}: {
  collection: HttpTypes.StoreCollection
  region: HttpTypes.StoreRegion
  layout?: "grid-3" | "grid-2" | "spotlight"
  priority?: boolean
}) {
  const {
    response: { products: pricedProducts },
  } = await listProducts({
    regionId: region.id,
    queryParams: {
      collection_id: collection.id,
      fields: "*variants.calculated_price",
    },
  })

  if (!pricedProducts?.length) {
    return null
  }

  const limit = layout === "grid-2" ? 4 : 3
  const gridClasses =
    layout === "grid-2"
      ? "grid grid-cols-1 sm:grid-cols-2 gap-6"
      : "grid grid-cols-1 sm:grid-cols-2 small:grid-cols-3 gap-6"

  return (
    <div className="content-container py-5 small:py-7">
      <div className="flex items-center justify-between mb-5 gap-4">
        <Heading
          level="h3"
          className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--ms-fg-primary)]"
        >
          {collection.title}
        </Heading>
        <InteractiveLink href={`/collections/${collection.handle}`}>
          Ver tudo
        </InteractiveLink>
      </div>
      <ul className={gridClasses}>
        {pricedProducts.slice(0, limit).map((product, idx) => (
          <li key={product.id}>
            <ProductPreview
              product={product}
              region={region}
              priority={priority && idx < 2}
            />
          </li>
        ))}
      </ul>
    </div>
  )
}
