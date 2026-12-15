import { Metadata } from "next"
import { notFound } from "next/navigation"

import { getCategoryByHandle } from "@lib/data/categories"
import { listRegions } from "@lib/data/regions"
import { resolveTenantTheme } from "@lib/data/themes"
import { getSiteOrigin, listCountryCodes } from "@lib/util/site"
import CategoryTemplate from "@modules/categories/templates"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"
import { parseOptionValueIds } from "@lib/util/product-option-filters"

type Props = {
  params: Promise<{ category: string[]; countryCode: string }>
  searchParams: Promise<
    Record<string, string | string[] | undefined> & {
      sortBy?: SortOptions
      page?: string
      optionValueIds?: string | string[]
    }
  >
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params
  try {
    const [productCategory, origin, regions, tenantTheme] = await Promise.all([
      getCategoryByHandle(params.category),
      getSiteOrigin(),
      listRegions(),
      resolveTenantTheme(),
    ])

    const title = productCategory.name
    const description = productCategory.description ?? `${title} category.`
    const path = `/categories/${params.category.map(encodeURIComponent).join("/")}`
    const tenantPrefix = `${origin}/${tenantTheme.store.slug}`

    return {
      title: `${title} | ${tenantTheme.store.name}`,
      description,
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
  } catch {
    notFound()
  }
}

export default async function CategoryPage(props: Props) {
  const searchParams = await props.searchParams
  const params = await props.params
  const { sortBy, page } = searchParams
  const optionValueIds = parseOptionValueIds(searchParams)

  const productCategory = await getCategoryByHandle(params.category)

  if (!productCategory) {
    notFound()
  }

  return (
    <CategoryTemplate
      category={productCategory}
      sortBy={sortBy}
      page={page}
      countryCode={params.countryCode}
      optionValueIds={optionValueIds}
    />
  )
}
