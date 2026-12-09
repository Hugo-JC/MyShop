import { HttpTypes } from "@medusajs/types"
import ProductRail from "@modules/home/components/featured-products/product-rail"

export default async function FeaturedProducts({
  collections,
  region,
  maxCollections = 3,
}: {
  collections: HttpTypes.StoreCollection[]
  region: HttpTypes.StoreRegion
  maxCollections?: number
}) {
  return collections.slice(0, maxCollections).map((collection) => (
    <li key={collection.id}>
      <ProductRail collection={collection} region={region} />
    </li>
  ))
}
