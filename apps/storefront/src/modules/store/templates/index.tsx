"use client"

import {
  Configure,
  InstantSearch,
  Pagination,
  RefinementList as InstantRefinementList,
  SortBy,
  useHits,
  useInstantSearch,
} from "react-instantsearch"
import type { Hit as HitType, SearchClient } from "instantsearch.js"
import Image from "next/image"

import {
  priceAttribute,
  PRODUCT_INDEX_NAME,
  searchClient,
} from "@lib/search-client"
import { convertToLocale } from "@lib/util/money"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Container, Text } from "@modules/common/components/ui"
import PlaceholderImage from "@modules/common/icons/placeholder-image"
import FavoriteButton from "@modules/products/components/favorite-button"
import { ProductGridSkeleton } from "@modules/products/components/product-skeleton"

type StoreHit = HitType<{
  id: string
  title: string | null
  handle: string | null
  thumbnail: string | null
  category?: string[]
  [key: string]: unknown
}>

function StoreHitsGrid({ currencyCode }: { currencyCode: string }) {
  const { items } = useHits<StoreHit>()
  const { status } = useInstantSearch()
  const minPriceAttr = priceAttribute("min_price", currencyCode)

  if ((status === "loading" || status === "stalled") && items.length === 0) {
    return <ProductGridSkeleton count={8} columns={4} />
  }

  return (
    <ul
      className="grid grid-cols-2 w-full small:grid-cols-3 medium:grid-cols-4 gap-5"
      data-testid="products-list"
    >
      {items.map((hit) => {
        const price = hit[minPriceAttr] as number | undefined
        const title = hit.title || "Produto"
        const category = Array.isArray(hit.category) ? hit.category[0] : "Catalogo"

        return (
          <li key={hit.objectID}>
            <div className="group block h-full">
              <div
                data-testid="product-wrapper"
                className="h-full flex flex-col justify-between rounded-[var(--ms-radius)] border border-[var(--ms-border-subtle)]/85 bg-[var(--ms-bg-surface)] p-4 transition-all duration-200 ease-out group-hover:-translate-y-0.5 group-hover:border-[var(--ms-fg-primary)]/45 group-hover:shadow-[0_12px_28px_rgba(9,9,11,0.08)]"
              >
                <div className="relative">
                  <LocalizedClientLink href={`/products/${hit.handle}`} aria-label={`Ver ${title}`} className="block">
                  <Container className="relative w-full overflow-hidden p-3 bg-[var(--ms-bg-subtle)] rounded-[calc(var(--ms-radius)-2px)] border-0 shadow-none aspect-[4/3]">
                    {hit.thumbnail ? (
                      <Image
                        src={hit.thumbnail}
                        alt={title}
                        fill
                        sizes="(max-width: 576px) 280px, (max-width: 768px) 360px, 480px"
                        className="object-contain p-3 transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <PlaceholderImage size={24} />
                      </div>
                    )}
                  </Container>
                  </LocalizedClientLink>
                  <div className="absolute top-2 right-2 z-10">
                    <FavoriteButton productId={hit.id} productTitle={title} />
                  </div>
                </div>

                <div className="flex flex-col mt-3.5 min-w-0">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--ms-fg-muted)] truncate">
                    {category || "Catalogo"}
                  </span>
                  <LocalizedClientLink href={`/products/${hit.handle}`} className="text-sm font-semibold text-[var(--ms-fg-primary)] truncate mt-0.5">
                    {title}
                  </LocalizedClientLink>
                  {typeof price === "number" && (
                    <Text className="text-sm font-semibold text-[var(--ms-fg-primary)] mt-1 tabular-nums">
                      {convertToLocale({
                        amount: price,
                        currency_code: currencyCode,
                      })}
                    </Text>
                  )}
                </div>
              </div>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

export default function StoreTemplate({
  currencyCode,
}: {
  currencyCode: string
}) {
  return (
    <InstantSearch
      indexName={PRODUCT_INDEX_NAME}
      searchClient={searchClient as unknown as SearchClient}
      future={{ preserveSharedStateOnUnmount: true }}
    >
      <Configure hitsPerPage={12} />
      <div
        className="flex flex-col small:flex-row small:items-start py-8 content-container"
        data-testid="category-container"
      >
        <div className="flex small:flex-col gap-8 py-4 mb-8 small:px-0 small:min-w-[240px] small:mr-8">
          <div>
            <Text className="txt-compact-small-plus text-[var(--ms-fg-muted)] mb-2">
              Ordenar por
            </Text>
            <SortBy
              items={[
                { label: "Mais recentes", value: PRODUCT_INDEX_NAME },
                {
                  label: "Preco: Menor -> Maior",
                  value: `${PRODUCT_INDEX_NAME}/sort/min_price_eur:ASC`,
                },
                {
                  label: "Preco: Maior -> Menor",
                  value: `${PRODUCT_INDEX_NAME}/sort/min_price_eur:DESC`,
                },
              ]}
              classNames={{
                select:
                  "border border-[var(--ms-border-subtle)] rounded-[var(--ms-radius)] px-3 py-2 text-small-regular bg-[var(--ms-bg-surface)] text-[var(--ms-fg-primary)] w-full",
              }}
            />
          </div>
          <div>
            <Text className="txt-compact-small-plus text-[var(--ms-fg-muted)] mb-2">
              Categoria
            </Text>
            <InstantRefinementList
              attribute="category"
              classNames={{
                list: "flex flex-col gap-y-2 text-small-regular text-[var(--ms-fg-primary)]",
                label: "flex items-center gap-x-2 cursor-pointer",
                count: "ml-auto text-[var(--ms-fg-muted)] text-xs tabular-nums",
              }}
            />
          </div>
          <div>
            <Text className="txt-compact-small-plus text-[var(--ms-fg-muted)] mb-2">
              Tamanhos
            </Text>
            <InstantRefinementList
              attribute="option_values"
              classNames={{
                list: "flex flex-col gap-y-2 text-small-regular text-[var(--ms-fg-primary)]",
                label: "flex items-center gap-x-2 cursor-pointer",
                count: "ml-auto text-[var(--ms-fg-muted)] text-xs tabular-nums",
              }}
            />
          </div>
        </div>
        <div className="w-full">
          <div className="mb-8 text-2xl-semi">
            <h1
              data-testid="store-page-title"
              className="text-2xl small:text-3xl font-bold tracking-tight text-[var(--ms-fg-primary)]"
            >
              Todos os produtos
            </h1>
          </div>
          <StoreHitsGrid currencyCode={currencyCode} />
          <div className="mt-12 flex justify-center">
            <Pagination
              classNames={{
                list: "flex items-center gap-x-2",
                link: "px-3 py-1 rounded-[var(--ms-radius)] text-small-regular text-[var(--ms-fg-muted)] hover:text-[var(--ms-fg-primary)]",
                selectedItem: "font-semibold text-[var(--ms-fg-primary)]",
              }}
            />
          </div>
        </div>
      </div>
    </InstantSearch>
  )
}
