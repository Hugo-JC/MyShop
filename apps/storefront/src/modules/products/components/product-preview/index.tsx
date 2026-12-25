import { getProductPrice } from "@lib/util/get-product-price"
import { isVariantInStock } from "@lib/util/inventory"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { ProductCard, Text, clx } from "@modules/common/components/ui"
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
      <ProductCard data-testid="product-wrapper">
        <div className="relative">
          <LocalizedClientLink
            href={`/products/${product.handle}`}
            aria-label={`Ver ${product.title}`}
            className="relative z-0 block"
          >
            <Thumbnail
              thumbnail={product.thumbnail}
              images={product.images}
              size={wide ? "wide" : "portrait"}
              isFeatured={isFeatured}
              priority={priority}
            />
          </LocalizedClientLink>
          <div
            className="absolute top-3 right-3 z-30 isolate pointer-events-auto"
            data-no-progress
          >
            <FavoriteButton
              productId={product.id}
              productTitle={product.title}
            />
          </div>
        </div>

        <div className="flex flex-col gap-1 pt-3.5">
          <div className="min-w-0 flex flex-col">
            <span className="ms-eyebrow block text-[11px] font-medium text-[var(--ms-fg-muted)] leading-tight truncate">
              {eyebrowLabel}
            </span>
            <LocalizedClientLink
              href={`/products/${product.handle}`}
              className="text-[15px] font-medium tracking-[-0.01em] text-[var(--ms-fg-primary)] leading-snug truncate mt-1 underline-offset-4 decoration-[var(--ms-border-subtle)] group-hover:underline"
              data-testid="product-title"
            >
              {product.title}
            </LocalizedClientLink>
          </div>

          <div className="flex items-center justify-between gap-3 min-h-[36px]">
            <div className="flex items-center gap-x-2 tabular-nums min-w-0">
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
                    className={clx("text-sm font-medium", {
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

            <QuickCartButton
              variantId={quickVariant?.id}
              productTitle={product.title}
            />
          </div>
        </div>
      </ProductCard>
    </article>
  )
}
