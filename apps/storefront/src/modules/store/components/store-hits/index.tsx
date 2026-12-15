"use client"

import type { Hit } from "instantsearch.js"
import { useEffect, useRef } from "react"
import { useHits, useInstantSearch } from "react-instantsearch"

import useSearchSettled from "@lib/hooks/use-search-settled"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { ProductCard, Text } from "@modules/common/components/ui"
import FavoriteButton from "@modules/products/components/favorite-button"
import QuickCartButton from "@modules/products/components/quick-cart-button"
import Thumbnail from "@modules/products/components/thumbnail"
import SkeletonProductGrid from "@modules/skeletons/templates/skeleton-product-grid"
import SearchPagination from "./pagination"
import HitPrice, { HitPricing } from "./price"

type ProductHit = Hit<
  {
    title: string | null
    handle: string | null
    thumbnail: string | null
  } & HitPricing
>

type StoreHitsProps = {
  hitsPerPage: number
  currencyCode: string
}

const StoreHits = ({ hitsPerPage, currencyCode }: StoreHitsProps) => {
  const { items } = useHits<ProductHit>()
  const { status, error, indexUiState } = useInstantSearch()
  const { isSearching, hasNoResultsYet } = useSearchSettled()

  const { page, ...refinements } = indexUiState
  const currentPage = page ?? 1
  const refinementKey = JSON.stringify(refinements)

  const settled = useRef({ page: currentPage, refinementKey })

  useEffect(() => {
    if (!isSearching) {
      settled.current = { page: currentPage, refinementKey }
    }
  }, [isSearching, currentPage, refinementKey])

  const isPagingOnly =
    refinementKey === settled.current.refinementKey &&
    currentPage !== settled.current.page

  const showSkeleton = hasNoResultsYet || (isSearching && isPagingOnly)

  if (status === "error") {
    return (
      <Text
        className="py-16 text-center text-ui-fg-error"
        data-testid="products-error"
      >
        Couldn&apos;t load products
        {error?.message ? `: ${error.message}` : "."}
      </Text>
    )
  }

  return (
    <>
      {showSkeleton ? (
        <SkeletonProductGrid numberOfProducts={hitsPerPage} />
      ) : !items.length ? (
        <Text
          className="py-16 text-center text-ui-fg-subtle"
          data-testid="no-products"
        >
          No products matched these filters.
        </Text>
      ) : (
        <ul
          className="grid grid-cols-1 sm:grid-cols-2 small:grid-cols-3 gap-6 w-full"
          data-testid="products-list"
        >
          {items.map((hit) =>
            hit.handle ? (
              <li key={hit.objectID} className="group block h-full">
                <article className="h-full" data-testid="product-wrapper">
                  <ProductCard>
                    <div className="relative">
                      <LocalizedClientLink
                        href={`/products/${hit.handle}`}
                        className="relative z-0 block"
                      >
                        <Thumbnail thumbnail={hit.thumbnail} size="portrait" />
                      </LocalizedClientLink>
                      <div
                        className="absolute top-3 right-3 z-30 isolate pointer-events-auto"
                        data-no-progress
                      >
                        <FavoriteButton
                          productId={hit.objectID}
                          productTitle={hit.title || "Produto"}
                        />
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5 pt-4 px-1.5 pb-1">
                      <LocalizedClientLink
                        href={`/products/${hit.handle}`}
                        className="text-[15px] font-semibold tracking-[-0.015em] text-zinc-800 group-hover:text-[var(--ms-fg-primary)] leading-snug truncate transition-colors duration-300"
                        data-testid="product-title"
                      >
                        {hit.title}
                      </LocalizedClientLink>

                      <div className="flex items-center justify-between gap-3 min-h-[40px]">
                        <div className="tabular-nums min-w-0">
                          <HitPrice hit={hit} currencyCode={currencyCode} />
                        </div>

                        <QuickCartButton
                          productHandle={hit.handle}
                          productTitle={hit.title || "Produto"}
                        />
                      </div>
                    </div>
                  </ProductCard>
                </article>
              </li>
            ) : null
          )}
        </ul>
      )}
      <SearchPagination />
    </>
  )
}

export default StoreHits
