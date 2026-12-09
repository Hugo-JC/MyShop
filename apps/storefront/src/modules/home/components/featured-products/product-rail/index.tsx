import { listProducts } from "@lib/data/products"
import { HttpTypes } from "@medusajs/types"
import { Text } from "@modules/common/components/ui"

import InteractiveLink from "@modules/common/components/interactive-link"
import ProductPreview from "@modules/products/components/product-preview"

export default async function ProductRail({
  collection,
  region,
}: {
  collection: HttpTypes.StoreCollection
  region: HttpTypes.StoreRegion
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

  return (
    <div className="content-container py-6 small:py-8">
      <div className="flex items-center justify-between mb-5 gap-4">
        <Text className="text-xl font-semibold tracking-tight text-[var(--ms-fg-primary)]">
          {collection.title}
        </Text>
        <InteractiveLink href={`/collections/${collection.handle}`}>
          Ver tudo
        </InteractiveLink>
      </div>
      <ul className="grid grid-cols-1 sm:grid-cols-2 small:grid-cols-3 gap-5">
        {pricedProducts.slice(0, 3).map((product) => (
          <li key={product.id}>
            <ProductPreview product={product} region={region} isFeatured />
          </li>
        ))}
      </ul>
    </div>
  )
}
