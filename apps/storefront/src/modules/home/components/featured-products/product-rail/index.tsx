import type { ElementStyleMap } from "@lib/theme-engine/contracts"
import { elementTextStyle } from "@lib/theme-engine/elements"
import { HttpTypes } from "@medusajs/types"
import InteractiveLink from "@modules/common/components/interactive-link"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Heading } from "@modules/common/components/ui"
import ProductPreview from "@modules/products/components/product-preview"

export default function ProductRail({
  title,
  subtitle,
  eyebrow,
  ctaLabel = "Ver tudo",
  href,
  collections,
  products,
  region,
  layout = "grid-3",
  columns,
  maxItems,
  priority = false,
  elements,
}: {
  title: string
  subtitle?: string
  eyebrow?: string
  ctaLabel?: string
  href?: string
  collections?: { id: string; title: string; handle: string }[]
  products: HttpTypes.StoreProduct[]
  region: HttpTypes.StoreRegion
  layout?: "grid-3" | "grid-2" | "spotlight"
  columns?: 3 | 4
  maxItems?: number
  priority?: boolean
  elements?: ElementStyleMap
}) {
  if (!products.length) {
    return null
  }

  const limit = maxItems ?? (layout === "grid-2" ? 4 : 6)
  const resolvedColumns = columns ?? (layout === "grid-2" ? 2 : 3)
  const gridClasses =
    resolvedColumns === 4
      ? "grid grid-cols-2 gap-x-4 gap-y-10 small:grid-cols-4 lg:gap-x-6"
      : resolvedColumns === 2
        ? "grid grid-cols-2 gap-x-4 gap-y-10 lg:gap-x-6"
        : "grid grid-cols-2 gap-x-4 gap-y-10 small:grid-cols-3 lg:gap-x-6"

  return (
    <div
      className="content-container"
      style={{ paddingBlock: "var(--ms-section-y, 56px)" }}
    >
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="flex flex-col gap-2">
          {eyebrow && (
            <span
              className="ms-eyebrow text-xs font-medium text-[var(--ms-fg-muted)]"
              style={elementTextStyle(elements, "catalog.eyebrow")}
            >
              {eyebrow}
            </span>
          )}
          {subtitle && (
            <span
              className="text-xs font-medium text-[var(--ms-fg-muted)]"
              style={elementTextStyle(elements, "catalog.subtitle")}
            >
              {subtitle}
            </span>
          )}
          <Heading
            level="h3"
            className="ms-heading text-[28px] text-[var(--ms-fg-primary)] sm:text-[34px]"
            style={elementTextStyle(elements, "catalog.title")}
          >
            {title}
          </Heading>
          {collections && collections.length > 0 && (
            <div className="ms-scroll-row -mx-6 flex items-center gap-x-4 overflow-x-auto whitespace-nowrap px-6 pt-1 text-xs text-[var(--ms-fg-muted)] sm:mx-0 sm:flex-wrap sm:gap-y-1.5 sm:overflow-visible sm:px-0">
              {collections.map((c, index) => (
                <span key={c.id} className="inline-flex items-center gap-4">
                  <LocalizedClientLink
                    href={`/collections/${c.handle}`}
                    className="whitespace-nowrap transition-colors hover:text-[var(--ms-fg-primary)]"
                  >
                    {c.title}
                  </LocalizedClientLink>
                  {index < collections.length - 1 && (
                    <span
                      aria-hidden="true"
                      className="text-[var(--ms-border-subtle)]"
                    >
                      /
                    </span>
                  )}
                </span>
              ))}
            </div>
          )}
        </div>
        {href && (
          <span style={elementTextStyle(elements, "catalog.cta")}>
            <InteractiveLink href={href}>{ctaLabel}</InteractiveLink>
          </span>
        )}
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
