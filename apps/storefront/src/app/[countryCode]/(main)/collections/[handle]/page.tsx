import { Metadata } from "next"
import { notFound } from "next/navigation"

import { getCollectionByHandle } from "@lib/data/collections"
import { listRegions } from "@lib/data/regions"
import { resolveTenantTheme } from "@lib/data/themes"
import { getSiteOrigin, listCountryCodes } from "@lib/util/site"
import CollectionTemplate from "@modules/collections/templates"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"
import { parseOptionValueIds } from "@lib/util/product-option-filters"

type Props = {
  params: Promise<{ handle: string; countryCode: string }>
  searchParams: Promise<
    Record<string, string | string[] | undefined> & {
      page?: string
      sortBy?: SortOptions
      optionValueIds?: string | string[]
    }
  >
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params
  const [collection, origin, regions, tenantTheme] = await Promise.all([
    getCollectionByHandle(params.handle),
    getSiteOrigin(),
    listRegions(),
    resolveTenantTheme(),
  ])

  if (!collection) {
    notFound()
  }

  const path = `/collections/${encodeURIComponent(params.handle)}`
  const tenantPrefix = `${origin}/${tenantTheme.store.slug}`
  return {
    title: `${collection.title} | ${tenantTheme.store.name}`,
    description: `${collection.title} collection`,
    alternates: {
      canonical: `${tenantPrefix}/${params.countryCode}${path}`,
      languages: Object.fromEntries(
        listCountryCodes(regions).map((code) => [
          `en-${code.toUpperCase()}`,
          `${tenantPrefix}/${code}${path}`,
        ])
      ),
    },
  }
}

export default async function CollectionPage(props: Props) {
  const searchParams = await props.searchParams
  const params = await props.params
  const { sortBy, page } = searchParams
  const optionValueIds = parseOptionValueIds(searchParams)

  const collection = await getCollectionByHandle(params.handle).then(
    (collection) => collection,
  )

  if (!collection) {
    notFound()
  }

  return (
    <CollectionTemplate
      collection={collection}
      page={page}
      sortBy={sortBy}
      countryCode={params.countryCode}
      optionValueIds={optionValueIds}
    />
  )
}
