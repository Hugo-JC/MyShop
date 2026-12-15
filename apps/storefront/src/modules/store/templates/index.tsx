"use client"

import type { Hit as HitType, SearchClient } from "instantsearch.js"
import {
  Configure,
  InstantSearch,
  useClearRefinements,
  useHits,
  usePagination,
  useRefinementList,
  useSortBy,
} from "react-instantsearch"

import {
  PRODUCT_INDEX_NAME,
  priceAttribute,
  searchClient,
} from "@lib/search-client"
import { convertToLocale } from "@lib/util/money"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import SmartImage from "@modules/common/components/smart-image"
import PlaceholderImage from "@modules/common/icons/placeholder-image"
import { ProductCard } from "@modules/common/components/ui"
import FavoriteButton from "@modules/products/components/favorite-button"
import QuickCartButton from "@modules/products/components/quick-cart-button"

type IndexedProductHit = HitType<{
  id: string
  title: string
  handle: string
  thumbnail?: string | null
  category?: string[]
  option_values?: string[]
  [key: string]: unknown
}>

function StoreFacetsAndSort({ currencyCode }: { currencyCode: string }) {
  const minAttr = priceAttribute("min_price", currencyCode)
  const sortItems = [
    { label: "Mais recentes", value: `${PRODUCT_INDEX_NAME}:created_at:desc` },
    { label: "Preco: Menor para Maior", value: `${PRODUCT_INDEX_NAME}:${minAttr}:asc` },
    { label: "Preco: Maior para Menor", value: `${PRODUCT_INDEX_NAME}:${minAttr}:desc` },
  ]
  const { currentRefinement, options, refine } = useSortBy({ items: sortItems })
  const categoryList = useRefinementList({ attribute: "category" })
  const optionList = useRefinementList({ attribute: "option_values" })
  const { canRefine, refine: clearAll } = useClearRefinements()

  return (
    <aside className="w-full small:w-[248px] shrink-0 flex flex-col gap-5">
      <div className="rounded-[22px] border border-black/[0.06] bg-[var(--ms-bg-surface)] p-5 flex flex-col gap-3.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--ms-fg-muted)]">
            Ordenar por
          </span>
          {canRefine && (
            <button
              type="button"
              onClick={() => clearAll()}
              className="text-xs font-medium text-[var(--ms-fg-primary)] hover:underline"
            >
              Limpar
            </button>
          )}
        </div>
        <div className="flex flex-col gap-2.5">
          {options.map((opt) => (
            <label
              key={opt.value}
              className="flex items-center gap-2.5 text-[13px] text-[var(--ms-fg-muted)] hover:text-[var(--ms-fg-primary)] transition-colors cursor-pointer"
            >
              <input
                type="radio"
                name="store-sort"
                checked={currentRefinement === opt.value}
                onChange={() => refine(opt.value)}
                className="accent-[var(--ms-accent)]"
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </div>
      </div>

      {categoryList.items.length > 0 && (
        <div className="rounded-[22px] border border-black/[0.06] bg-[var(--ms-bg-surface)] p-5 flex flex-col gap-3.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--ms-fg-muted)]">
            Categorias
          </span>
          <div className="flex flex-col gap-2.5">
            {categoryList.items.map((item) => (
              <label
                key={item.value}
                className="flex items-center justify-between gap-2 text-[13px] text-[var(--ms-fg-muted)] hover:text-[var(--ms-fg-primary)] transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={item.isRefined}
                    onChange={() => categoryList.refine(item.value)}
                    className="accent-[var(--ms-accent)]"
                  />
                  <span>{item.label}</span>
                </span>
                <span className="text-[11px] text-[var(--ms-fg-muted)] tabular-nums">
                  {item.count}
                </span>
              </label>
            ))}
          </div>
        </div>
      )}

      {optionList.items.length > 0 && (
        <div className="rounded-[22px] border border-black/[0.06] bg-[var(--ms-bg-surface)] p-5 flex flex-col gap-3.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--ms-fg-muted)]">
            Tamanhos
          </span>
          <div className="flex flex-wrap gap-2">
            {optionList.items.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => optionList.refine(item.value)}
                className={`px-3 py-1 text-xs font-medium rounded-full border transition-colors duration-200 ${
                  item.isRefined
                    ? "bg-[var(--ms-accent)] text-[var(--ms-accent-fg)] border-[var(--ms-accent)]"
                    : "border-black/[0.08] text-[var(--ms-fg-muted)] hover:border-[var(--ms-fg-primary)] hover:text-[var(--ms-fg-primary)]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </aside>
  )
}

function StoreProductResults({ currencyCode }: { currencyCode: string }) {
  const { items } = useHits<IndexedProductHit>()
  const { currentRefinement, nbPages, refine } = usePagination()
  const minAttr = priceAttribute("min_price", currencyCode)

  return (
    <div className="flex-1 flex flex-col gap-6">
      <div className="flex items-baseline justify-between">
        <h1
          className="text-2xl small:text-3xl font-bold tracking-tight text-[var(--ms-fg-primary)]"
          data-testid="store-page-title"
        >
          Todos os produtos
        </h1>
        <span className="text-xs text-[var(--ms-fg-muted)]">
          {items.length} {items.length === 1 ? "produto" : "produtos"}
        </span>
      </div>

      {items.length === 0 ? (
        <div className="rounded-[var(--ms-radius)] border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-surface)] p-8 text-center text-sm text-[var(--ms-fg-muted)]">
          Nenhum produto encontrado com os filtros selecionados.
        </div>
      ) : (
        <ul
          className="grid grid-cols-1 sm:grid-cols-2 small:grid-cols-3 gap-6"
          data-testid="products-list"
        >
          {items.map((hit, idx) => {
            const rawPrice = hit[minAttr]
            const formattedPrice =
              typeof rawPrice === "number"
                ? convertToLocale({ amount: rawPrice, currency_code: currencyCode })
                : null

            return (
              <li key={hit.objectID} className="group block h-full">
                <article className="h-full" data-testid="product-wrapper">
                  <ProductCard>
                    <div className="relative">
                      <LocalizedClientLink
                        href={`/products/${hit.handle}`}
                        className="relative z-0 block aspect-[4/5] w-full overflow-hidden rounded-[var(--ms-radius)] bg-[var(--ms-bg-subtle)] group-hover:bg-[#ECECEE] transition-colors duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                      >
                        {hit.thumbnail ? (
                          <SmartImage
                            src={hit.thumbnail}
                            alt={hit.title}
                            priority={idx < 4}
                            fill
                            sizes="(max-width: 768px) 50vw, 25vw"
                            className="object-contain p-4 sm:p-5 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform group-hover:scale-[1.06]"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[var(--ms-fg-muted)]">
                            <PlaceholderImage size={24} />
                          </div>
                        )}
                      </LocalizedClientLink>
                      <div
                        className="absolute top-3 right-3 z-30 isolate pointer-events-auto"
                        data-no-progress
                      >
                        <FavoriteButton
                          productId={hit.id || hit.objectID}
                          productTitle={hit.title}
                        />
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5 pt-4 px-1.5 pb-1">
                      <div className="min-w-0 flex flex-col">
                        {hit.category?.[0] && (
                          <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--ms-fg-muted)] leading-tight truncate">
                            {hit.category[0]}
                          </span>
                        )}
                        <LocalizedClientLink
                          href={`/products/${hit.handle}`}
                          className="text-[15px] font-semibold tracking-[-0.015em] text-zinc-800 group-hover:text-[var(--ms-fg-primary)] leading-snug truncate mt-0.5 transition-colors duration-300"
                          data-testid="product-title"
                        >
                          {hit.title}
                        </LocalizedClientLink>
                      </div>

                      <div className="flex items-center justify-between gap-3 min-h-[40px]">
                        {formattedPrice ? (
                          <span
                            className="text-sm font-medium text-[var(--ms-fg-primary)] tabular-nums"
                            data-testid="price"
                          >
                            {formattedPrice}
                          </span>
                        ) : (
                          <span />
                        )}

                        <QuickCartButton
                          productHandle={hit.handle}
                          productTitle={hit.title}
                        />
                      </div>
                    </div>
                  </ProductCard>
                </article>
              </li>
            )
          })}
        </ul>
      )}

      {nbPages > 1 && (
        <div className="flex justify-center gap-2 pt-4" data-testid="product-pagination">
          {Array.from({ length: nbPages }, (_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => refine(idx)}
              className={`px-3 py-1.5 text-sm rounded-[var(--ms-radius)] border transition-colors ${
                currentRefinement === idx
                  ? "bg-[var(--ms-accent)] text-[var(--ms-accent-fg)] border-[var(--ms-accent)]"
                  : "border-[var(--ms-border-subtle)] text-[var(--ms-fg-muted)] hover:text-[var(--ms-fg-primary)]"
              }`}
            >
              {idx + 1}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default function StoreTemplate({
  currencyCode,
}: {
  currencyCode: string
}) {
  return (
    <div
      className="content-container py-8 flex flex-col small:flex-row gap-8"
      data-testid="category-container"
    >
      <InstantSearch
        indexName={PRODUCT_INDEX_NAME}
        searchClient={searchClient as unknown as SearchClient}
        future={{ preserveSharedStateOnUnmount: true }}
      >
        <Configure hitsPerPage={12} />
        <StoreFacetsAndSort currencyCode={currencyCode} />
        <StoreProductResults currencyCode={currencyCode} />
      </InstantSearch>
    </div>
  )
}
