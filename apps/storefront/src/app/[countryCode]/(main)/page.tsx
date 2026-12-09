import { Metadata } from "next"

import { listCollections } from "@lib/data/collections"
import { getRegion, listRegions } from "@lib/data/regions"
import { resolveTenantTheme } from "@lib/data/themes"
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
  const [origin, regions, tenantTheme] = await Promise.all([
    getSiteOrigin(),
    listRegions(),
    resolveTenantTheme(),
  ])

  const storeName =
    tenantTheme.theme.settings.brand.store_name || tenantTheme.store.name

  return {
    title: `${storeName} | Mindshop`,
    description:
      tenantTheme.theme.settings.hero.subheadline ||
      "Loja multi-tenant Mindshop com tema validado.",
    alternates: {
      canonical: `${origin}/${countryCode}`,
      languages: {
        ...Object.fromEntries(
          listCountryCodes(regions).map((code) => [
            `en-${code.toUpperCase()}`,
            `${origin}/${code}`,
          ])
        ),
        "x-default": origin,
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

  const [region, { collections }, origin, regions, tenantTheme] =
    await Promise.all([
      getRegion(countryCode),
      listCollections({ fields: "id, handle, title" }),
      getSiteOrigin(),
      listRegions(),
      resolveTenantTheme({
        tenant: search?.tenant,
        preview: search?.preview === "draft",
      }),
    ])

  if (!collections || !region) {
    return null
  }

  const settings = tenantTheme.theme.settings
  const sections = tenantTheme.theme.sections
  const storeName = settings.brand.store_name || tenantTheme.store.name
  const homeUrl = `${origin}/${countryCode}`
  const returnPolicies = buildRegionsReturnPolicies(regions)
  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: storeName,
      url: origin,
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

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: toJsonLd(structuredData) }}
      />
      <Hero hero={settings.hero} storeName={storeName} />
      <section className="py-10 small:py-12">
        <div className="content-container mb-4">
          <h2 className="text-2xl small:text-[32px] font-bold tracking-tight text-[var(--ms-fg-primary)]">
            Explorar por colecao
          </h2>
        </div>
        <ul className="flex flex-col gap-y-2">
          <FeaturedProducts
            collections={collections}
            region={region}
            maxCollections={maxCollections}
          />
        </ul>
      </section>
      {storySection && (
        <BrandStory
          editorial={settings.editorial}
          storeName={storeName}
          themeId={tenantTheme.theme.theme_id}
        />
      )}
    </>
  )
}
