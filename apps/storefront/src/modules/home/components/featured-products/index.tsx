import { listProducts } from "@lib/data/products"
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
  const visible = collections.slice(0, maxCollections)
  const collectionRails = await Promise.all(
    visible.map(async (collection) => {
      const {
        response: { products },
      } = await listProducts({
        regionId: region.id,
        queryParams: {
          collection_id: collection.id,
          limit: 4,
          fields: "*variants.calculated_price",
        },
      })

      return { collection, products }
    })
  )

  const populatedRails = collectionRails.filter(
    ({ products }) => products.length > 0
  )

  if (populatedRails.length > 0) {
    return (
      <>
        <li>
          <div className="content-container mb-4">
            <h2 className="text-2xl small:text-[32px] font-bold tracking-tight text-[var(--ms-fg-primary)]">
              Explorar por colecao
            </h2>
          </div>
        </li>
        {populatedRails.map(({ collection, products }, idx) => (
          <li key={collection.id}>
            <ProductRail
              title={collection.title}
              href={`/collections/${collection.handle}`}
              products={products}
              region={region}
              layout="grid-2"
              priority={idx === 0}
            />
          </li>
        ))}
      </>
    )
  }

  const {
    response: { products },
  } = await listProducts({
    regionId: region.id,
    queryParams: {
      limit: 4,
      fields: "*variants.calculated_price",
    },
  })

  if (products.length === 0) {
    return null
  }

  return (
    <li>
      <ProductRail
        title="Produtos em destaque"
        href="/mystore"
        products={products}
        region={region}
        layout="grid-2"
        priority
      />
    </li>
  )
}
