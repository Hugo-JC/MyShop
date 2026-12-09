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

type StoreHit = HitType<{
  id: string
  title: string | null
  handle: string | null
  thumbnail: string | null
  [key: string]: unknown
}>

function StoreHitsGrid({ currencyCode }: { currencyCode: string }) {
  const { items } = useHits<StoreHit>()
  const { status } = useInstantSearch()
  const minPriceAttr = priceAttribute("min_price", currencyCode)

  if (status === "loading" && items.length === 0) {
    return (
      <div className="grid grid-cols-2 small:grid-cols-3 medium:grid-cols-4 gap-x-6 gap-y-8 flex-1">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="animate-pulse">
            <div className="aspect-[9/16] w-full bg-gray-100 rounded-rounded" />
            <div className="h-5 w-2/3 bg-gray-100 mt-2 rounded" />
          </div>
        ))}
      </div>
    )
  }

  return (
    <ul
      className="grid grid-cols-2 w-full small:grid-cols-3 medium:grid-cols-4 gap-x-6 gap-y-8"
      data-testid="products-list"
    >
      {items.map((hit) => {
        const price = hit[minPriceAttr] as number | undefined
        return (
          <li key={hit.objectID}>
            <LocalizedClientLink
              href={`/products/${hit.handle}`}
              className="group"
            >
              <div data-testid="product-wrapper">
                <Container className="relative w-full overflow-hidden p-4 bg-ui-bg-subtle shadow-elevation-card-rest rounded-large aspect-[9/16]">
                  {hit.thumbnail ? (
                    <Image
                      src={hit.thumbnail}
                      alt={hit.title || "Product"}
                      fill
                      sizes="(max-width: 576px) 280px, (max-width: 768px) 360px, 480px"
                      className="object-cover object-center"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <PlaceholderImage size={24} />
                    </div>
                  )}
                </Container>
                <div className="flex txt-compact-medium mt-4 justify-between">
                  <Text className="text-ui-fg-subtle">{hit.title}</Text>
                  {typeof price === "number" && (
                    <Text className="text-ui-fg-muted">
                      {convertToLocale({
                        amount: price,
                        currency_code: currencyCode,
                      })}
                    </Text>
                  )}
                </div>
              </div>
            </LocalizedClientLink>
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
        className="flex flex-col small:flex-row small:items-start py-6 content-container"
        data-testid="category-container"
      >
        <div className="flex small:flex-col gap-8 py-4 mb-8 small:px-0 small:min-w-[240px] small:mr-8">
          <div>
            <Text className="txt-compact-small-plus text-ui-fg-muted mb-2">
              Sort by
            </Text>
            <SortBy
              items={[
                { label: "Latest Arrivals", value: PRODUCT_INDEX_NAME },
                {
                  label: "Price: Low -> High",
                  value: `${PRODUCT_INDEX_NAME}/sort/min_price_eur:ASC`,
                },
                {
                  label: "Price: High -> Low",
                  value: `${PRODUCT_INDEX_NAME}/sort/min_price_eur:DESC`,
                },
              ]}
              classNames={{
                select:
                  "border border-ui-border-base rounded-rounded px-3 py-2 text-small-regular bg-white w-full",
              }}
            />
          </div>
          <div>
            <Text className="txt-compact-small-plus text-ui-fg-muted mb-2">
              Category
            </Text>
            <InstantRefinementList
              attribute="category"
              classNames={{
                list: "flex flex-col gap-y-2 text-small-regular text-ui-fg-subtle",
                label: "flex items-center gap-x-2 cursor-pointer",
                count: "ml-auto text-ui-fg-muted text-xs",
              }}
            />
          </div>
          <div>
            <Text className="txt-compact-small-plus text-ui-fg-muted mb-2">
              Options
            </Text>
            <InstantRefinementList
              attribute="option_values"
              classNames={{
                list: "flex flex-col gap-y-2 text-small-regular text-ui-fg-subtle",
                label: "flex items-center gap-x-2 cursor-pointer",
                count: "ml-auto text-ui-fg-muted text-xs",
              }}
            />
          </div>
        </div>
        <div className="w-full">
          <div className="mb-8 text-2xl-semi">
            <h1 data-testid="store-page-title">All products</h1>
          </div>
          <StoreHitsGrid currencyCode={currencyCode} />
          <div className="mt-12 flex justify-center">
            <Pagination
              classNames={{
                list: "flex items-center gap-x-2",
                link: "px-3 py-1 rounded-rounded text-small-regular text-ui-fg-subtle hover:text-ui-fg-base",
                selectedItem: "font-semibold text-ui-fg-base",
              }}
            />
          </div>
        </div>
      </div>
    </InstantSearch>
  )
}
