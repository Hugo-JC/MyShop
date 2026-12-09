import { Text, clx } from "@modules/common/components/ui"
import { getProductPrice } from "@lib/util/get-product-price"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Thumbnail from "../thumbnail"

export default async function ProductPreview({
  product,
  isFeatured,
  region: _region,
}: {
  product: HttpTypes.StoreProduct
  isFeatured?: boolean
  region: HttpTypes.StoreRegion
}) {
  const { cheapestPrice } = getProductPrice({
    product,
  })

  const eyebrowLabel =
    product.categories?.[0]?.name || product.collection?.title || "Catalogo"

  return (
    <LocalizedClientLink
      href={`/products/${product.handle}`}
      className="group block"
    >
      <div
        data-testid="product-wrapper"
        className="rounded-[var(--ms-radius)] border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-surface)] p-4 transition-all duration-200 ease-out group-hover:-translate-y-0.5 group-hover:border-[var(--ms-accent)]/45 group-hover:shadow-sm"
      >
        <Thumbnail
          thumbnail={product.thumbnail}
          images={product.images}
          size="full"
          isFeatured={isFeatured}
        />
        <div className="flex items-end gap-3 mt-4 px-0.5 justify-between">
          <div className="min-w-0">
            <span className="block text-[11px] font-medium text-[var(--ms-fg-muted)] truncate">
              {eyebrowLabel}
            </span>
            <Text
              className="text-sm font-semibold text-[var(--ms-fg-primary)] truncate mt-0.5"
              data-testid="product-title"
            >
              {product.title}
            </Text>
          </div>
          <div className="flex items-center gap-x-2 shrink-0 tabular-nums">
            {cheapestPrice && (
              <>
                {cheapestPrice.price_type === "sale" && (
                  <Text
                    className="line-through text-xs text-[var(--ms-fg-muted)]"
                    data-testid="original-price"
                  >
                    {cheapestPrice.original_price}
                  </Text>
                )}
                <Text
                  className={clx("text-sm font-semibold", {
                    "text-[var(--ms-accent)]":
                      cheapestPrice.price_type === "sale",
                    "text-[var(--ms-fg-primary)]":
                      cheapestPrice.price_type !== "sale",
                  })}
                  data-testid="price"
                >
                  {cheapestPrice.calculated_price}
                </Text>
              </>
            )}
          </div>
        </div>
      </div>
    </LocalizedClientLink>
  )
}
