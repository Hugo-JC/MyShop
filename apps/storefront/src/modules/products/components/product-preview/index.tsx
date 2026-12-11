import { getProductPrice } from "@lib/util/get-product-price"
import { isVariantInStock } from "@lib/util/inventory"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Text, clx } from "@modules/common/components/ui"
import FavoriteButton from "../favorite-button"
import QuickCartButton from "../quick-cart-button"
import Thumbnail from "../thumbnail"

export default async function ProductPreview({
  product,
  isFeatured,
  wide,
  priority = false,
  region: _region,
}: {
  product: HttpTypes.StoreProduct
  isFeatured?: boolean
  wide?: boolean
  priority?: boolean
  region: HttpTypes.StoreRegion
}) {
  const { cheapestPrice } = getProductPrice({
    product,
  })

  const eyebrowLabel =
    product.categories?.[0]?.name || product.collection?.title || "Catalogo"

  const quickVariant =
    product.variants?.find((v) => isVariantInStock(v)) || product.variants?.[0]

  return (
    <article className="group block h-full">
      <div
        data-testid="product-wrapper"
        className="h-full flex flex-col justify-between rounded-[var(--ms-radius)] border border-[var(--ms-border-subtle)]/85 bg-[var(--ms-bg-surface)] p-4 sm:p-5 shadow-[0_1px_2px_rgba(9,9,11,0.03)] transition-all duration-200 ease-out group-hover:-translate-y-0.5 group-hover:border-[var(--ms-fg-primary)]/45 group-hover:shadow-[0_12px_28px_rgba(9,9,11,0.08)]"
      >
        <div className="relative">
          <LocalizedClientLink
            href={`/products/${product.handle}`}
            aria-label={`Ver ${product.title}`}
            className="relative z-0 block"
          >
            <Thumbnail
              thumbnail={product.thumbnail}
              images={product.images}
              size={wide ? "wide" : "full"}
              isFeatured={isFeatured}
              priority={priority}
            />
          </LocalizedClientLink>
          <div
            className="absolute top-2.5 right-2.5 z-30 isolate pointer-events-auto"
            data-no-progress
          >
            <FavoriteButton
              productId={product.id}
              productTitle={product.title}
            />
          </div>
        </div>

        <div className="flex items-end gap-3 mt-4 justify-between">
          <div className="min-w-0 flex flex-col">
            <span className="block text-[11px] font-medium uppercase tracking-wider text-[var(--ms-fg-muted)] leading-tight truncate">
              {eyebrowLabel}
            </span>
            <LocalizedClientLink
              href={`/products/${product.handle}`}
              className="text-[15px] font-semibold text-[var(--ms-fg-primary)] leading-snug truncate mt-0.5"
              data-testid="product-title"
            >
              {product.title}
            </LocalizedClientLink>
            <div className="flex items-center gap-x-2 mt-0.5 tabular-nums">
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

          <QuickCartButton
            variantId={quickVariant?.id}
            productTitle={product.title}
          />
        </div>
      </div>
    </article>
  )
}
