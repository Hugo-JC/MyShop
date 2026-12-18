import { listProductsWithSort } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import { OptionValueIds } from "@lib/util/product-option-filters"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import ProductPreview from "@modules/products/components/product-preview"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"

const PRODUCT_LIMIT = 12

type PaginatedProductsParams = {
  limit: number
  collection_id?: string[]
  category_id?: string[]
  id?: string[]
  order?: string
}

export default async function PaginatedProducts({
  sortBy,
  page,
  collectionId,
  categoryId,
  productsIds,
  countryCode,
  optionValueIds,
}: {
  sortBy?: SortOptions
  page: number
  collectionId?: string
  categoryId?: string
  productsIds?: string[]
  countryCode: string
  optionValueIds?: OptionValueIds
}) {
  const queryParams: PaginatedProductsParams = {
    limit: PRODUCT_LIMIT,
  }

  if (collectionId) {
    queryParams["collection_id"] = [collectionId]
  }

  if (categoryId) {
    queryParams["category_id"] = [categoryId]
  }

  if (productsIds) {
    queryParams["id"] = productsIds
  }

  if (sortBy === "created_at") {
    queryParams["order"] = "created_at"
  }

  const region = await getRegion(countryCode)

  if (!region) {
    return null
  }

  let products: Awaited<
    ReturnType<typeof listProductsWithSort>
  >["response"]["products"] = []
  let count = 0
  try {
    const res = await listProductsWithSort({
      page,
      queryParams,
      sortBy,
      countryCode,
      optionValueIds,
    })
    products = res.response.products
    count = res.response.count
  } catch (error) {
    console.warn("[MyShop] Failed to load paginated products:", error)
    return (
      <div className="w-full rounded-2xl border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-surface)] p-8 text-center text-sm text-[var(--ms-fg-muted)]">
        Não foi possível carregar o catálogo neste momento. Tente atualizar a
        página dentro de instantes.
      </div>
    )
  }

  const totalPages = Math.ceil(count / PRODUCT_LIMIT)

  return (
    <>
      <ul
        className="grid grid-cols-1 sm:grid-cols-2 small:grid-cols-3 medium:grid-cols-4 gap-5 w-full"
        data-testid="products-list"
      >
        {products.map((p, idx) => (
          <li key={p.id}>
            <ProductPreview product={p} region={region} priority={idx < 4} />
          </li>
        ))}
      </ul>
      {totalPages > 1 && (
        <div className="flex justify-center w-full mt-12">
          <div className="flex gap-2 items-center" data-testid="product-pagination">
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
              <LocalizedClientLink
                key={p}
                href={`?page=${p}${sortBy ? `&sortBy=${sortBy}` : ""}`}
                className={`px-3 py-1.5 text-sm rounded-[var(--ms-radius)] border transition-colors ${
                  p === page
                    ? "bg-[var(--ms-accent)] text-[var(--ms-accent-fg)] border-[var(--ms-accent)]"
                    : "border-[var(--ms-border-subtle)] text-[var(--ms-fg-muted)] hover:text-[var(--ms-fg-primary)]"
                }`}
              >
                {p}
              </LocalizedClientLink>
            ))}
          </div>
        </div>
      )}
    </>
  )
}
