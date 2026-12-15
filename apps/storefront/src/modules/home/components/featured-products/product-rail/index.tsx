import { HttpTypes } from "@medusajs/types"
import InteractiveLink from "@modules/common/components/interactive-link"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Heading } from "@modules/common/components/ui"
import ProductPreview from "@modules/products/components/product-preview"

export default function ProductRail({
  title,
  subtitle,
  href,
  collections,
  products,
  region,
  layout = "grid-3",
  maxItems,
  priority = false,
}: {
  title: string
  subtitle?: string
  href?: string
  collections?: { id: string; title: string; handle: string }[]
  products: HttpTypes.StoreProduct[]
  region: HttpTypes.StoreRegion
  layout?: "grid-3" | "grid-2" | "spotlight"
  maxItems?: number
  priority?: boolean
}) {
  if (!products.length) {
    return null
  }

  const limit = maxItems ?? (layout === "grid-2" ? 4 : 6)
  const gridClasses =
    layout === "grid-2"
      ? "grid grid-cols-1 sm:grid-cols-2 gap-6 lg:gap-7"
      : "grid grid-cols-1 sm:grid-cols-2 small:grid-cols-3 gap-6 lg:gap-7"

  return (
    <div className="content-container py-4 small:py-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-6 gap-4">
        <div className="flex flex-col gap-1.5">
          {subtitle && (
            <span className="text-xs font-medium text-[var(--ms-fg-muted)]">
              {subtitle}
            </span>
          )}
          <Heading
            level="h3"
            className="text-2xl sm:text-[28px] font-semibold tracking-tight text-[var(--ms-fg-primary)]"
          >
            {title}
          </Heading>
          {collections && collections.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs text-[var(--ms-fg-muted)]">
              {collections.map((c, index) => (
                <span key={c.id} className="inline-flex items-center gap-4">
                  <LocalizedClientLink
                    href={`/collections/${c.handle}`}
                    className="hover:text-[var(--ms-fg-primary)] transition-colors whitespace-nowrap"
                  >
                    {c.title}
                  </LocalizedClientLink>
                  {index < collections.length - 1 && (
                    <span aria-hidden="true" className="text-[var(--ms-border-subtle)]">
                      /
                    </span>
                  )}
                </span>
              ))}
            </div>
          )}
        </div>
        {href && <InteractiveLink href={href}>Ver tudo</InteractiveLink>}
      </div>
      <ul className={gridClasses} data-testid="featured-products-grid">
        {products.slice(0, limit).map((product, idx) => (
          <li key={product.id}>
            <ProductPreview
              product={product}
              region={region}
              priority={priority && idx < 3}
            />
          </li>
        ))}
      </ul>
    </div>
  )
}
