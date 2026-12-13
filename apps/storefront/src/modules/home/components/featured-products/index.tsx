import { HttpTypes } from "@medusajs/types"
import ProductRail from "@modules/home/components/featured-products/product-rail"
import { ProductRailSkeleton } from "@modules/products/components/product-skeleton"
import { Suspense } from "react"

export default async function FeaturedProducts({
  collections,
  region,
  maxCollections = 3,
}: {
  collections: HttpTypes.StoreCollection[]
  region: HttpTypes.StoreRegion
  maxCollections?: number
}) {
  const visible = collections.slice(0, maxCollections)
  if (!visible.length) return null

  return (
    <>
      {visible.map((collection, idx) => (
        <li key={collection.id}>
          <Suspense fallback={<ProductRailSkeleton layout="grid-2" />}>
            <ProductRail
              collection={collection}
              region={region}
              layout="grid-2"
              priority={idx === 0}
            />
          </Suspense>
        </li>
      ))}
    </>
  )
}
