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

  const first = visible[0]
  const paired = visible.length >= 3 ? visible.slice(1, 3) : []
  const remaining = visible.length >= 3 ? visible.slice(3) : visible.slice(1)

  return (
    <>
      <li key={first.id}>
        <Suspense fallback={<ProductRailSkeleton layout="grid-3" />}>
          <ProductRail collection={first} region={region} layout="grid-3" />
        </Suspense>
      </li>

      {paired.length === 2 && (
        <li key={`paired-${paired[0].id}-${paired[1].id}`}>
          <div className="content-container py-5 small:py-7 grid grid-cols-1 small:grid-cols-2 gap-6">
            {paired.map((collection) => (
              <Suspense
                key={collection.id}
                fallback={<ProductRailSkeleton layout="spotlight" />}
              >
                <ProductRail
                  collection={collection}
                  region={region}
                  layout="spotlight"
                />
              </Suspense>
            ))}
          </div>
        </li>
      )}

      {remaining.map((collection) => (
        <li key={collection.id}>
          <Suspense fallback={<ProductRailSkeleton layout="grid-2" />}>
            <ProductRail
              collection={collection}
              region={region}
              layout="grid-2"
            />
          </Suspense>
        </li>
      ))}
    </>
  )
}
