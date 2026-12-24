import { Metadata } from "next"
import { redirect } from "next/navigation"

import { listCollections } from "@lib/data/collections"
import { getRegion, listRegions } from "@lib/data/regions"
import { resolveTenantTheme } from "@lib/data/themes"
import { readEditorialContent } from "@lib/theme-engine/elements"
import { StoreNotFoundError } from "@lib/store-errors"
import { toJsonLd } from "@lib/util/product-structured-data"
import { getSiteOrigin, listCountryCodes } from "@lib/util/site"
import { buildRegionsReturnPolicies } from "@lib/util/store-policies"
import BrandStory from "@modules/home/components/brand-story"
import FeaturedProducts from "@modules/home/components/featured-products"
import Hero from "@modules/home/components/hero"

export const dynamic = "force-dynamic"

export async function generateMetadata(props: {
  params: Promise<{ countryCode: string }>
}): Promise<Metadata> {
  const { countryCode } = await props.params
  const [origin, regions] = await Promise.all([getSiteOrigin(), listRegions()])
  const tenantTheme = await resolveTenantTheme().catch(() => null)

  if (!tenantTheme) {
    return {
      title: "Loja não encontrada | MyShop",
      description: "Esta loja não existe ou está indisponível.",
    }
  }

  const storeName =
    tenantTheme.theme.settings.brand.store_name || tenantTheme.store.name
  const tenantPrefix = tenantTheme.store.slug
  const canonical = `${origin}/${tenantPrefix}/${countryCode}`

  return {
    title: `${storeName} | MyShop`,
    description:
      tenantTheme.theme.settings.hero.subheadline ||
      "Loja multi-tenant MyShop com tema validado.",
    alternates: {
      canonical,
      languages: {
        ...Object.fromEntries(
          listCountryCodes(regions).map((code) => [
            `en-${code.toUpperCase()}`,
            `${origin}/${tenantPrefix}/${code}`,
          ])
        ),
        "x-default": `${origin}/${tenantPrefix}/${countryCode}`,
      },
    },
  }
}

export default async function Home(props: {
  params: Promise<{ countryCode: string }>
  searchParams?: Promise<{ tenant?: string; preview?: string }>
}) {
  const params = await props.params
  const search = props.searchParams ? await props.searchParams : {}
  const { countryCode } = params

  let tenantTheme: Awaited<ReturnType<typeof resolveTenantTheme>>
  try {
    tenantTheme = await resolveTenantTheme({
      tenant: search?.tenant,
      preview: search?.preview === "draft",
    })
  } catch (error) {
    if (error instanceof StoreNotFoundError) {
      redirect("/loja-nao-encontrada")
    }
    throw error
  }

  const [region, { collections }, origin, regions] = await Promise.all([
    getRegion(countryCode),
    listCollections({ fields: "id, handle, title" }),
    getSiteOrigin(),
    listRegions(),
  ])

  if (!region) {
    return null
  }

  const settings = tenantTheme.theme.settings
  const sections = tenantTheme.theme.sections
  const storeName = settings.brand.store_name || tenantTheme.store.name
  const homeUrl = `${origin}/${tenantTheme.store.slug}/${countryCode}`
  const returnPolicies = buildRegionsReturnPolicies(regions)
  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: storeName,
      url: homeUrl,
      ...(returnPolicies.length
        ? { hasMerchantReturnPolicy: returnPolicies }
        : {}),
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: storeName,
      url: homeUrl,
      potentialAction: {
        "@type": "SearchAction",
        target: {
          "@type": "EntryPoint",
          urlTemplate: `${homeUrl}/search?q={search_term_string}`,
        },
        "query-input": "required name=search_term_string",
      },
    },
  ]

  const featuredSection = sections.find(
    (s) => s.type === "featured_collections" && s.enabled
  )
  const maxCollections = Number(featuredSection?.settings?.max_collections ?? 3)
  const storySection = sections.find(
    (s) => s.type === "brand_story" && s.enabled
  )
  const editorialContent = readEditorialContent(sections)

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: toJsonLd(structuredData) }}
      />
      <Hero
        hero={settings.hero}
        storeName={storeName}
        elements={settings.elements}
      />
      <section className="small:py-3">
        <ul className="flex flex-col gap-y-2">
          <FeaturedProducts
            collections={collections ?? []}
            region={region}
            maxCollections={maxCollections}
            sections={sections}
            elements={settings.elements}
          />
        </ul>
      </section>
      {storySection && (
        <BrandStory
          editorial={settings.editorial}
          storeName={storeName}
          themeId={tenantTheme.theme.theme_id}
          eyebrow={editorialContent.eyebrow}
          ctaLabel={editorialContent.ctaLabel}
          elements={settings.elements}
        />
      )}
    </>
  )
}
