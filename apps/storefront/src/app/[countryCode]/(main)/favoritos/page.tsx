import { getRegion } from "@lib/data/regions"
import { resolveTenantTheme } from "@lib/data/themes"
import FavoritesTemplate from "@modules/favorites/templates"
import { Metadata } from "next"
import { notFound } from "next/navigation"

export const metadata: Metadata = {
  title: "Favoritos | MyStore",
  description: "Veja e gerencie os seus produtos favoritos na MyStore.",
  robots: { index: false, follow: false },
}

export default async function FavoritesPage(props: {
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await props.params
  const [region, tenantTheme] = await Promise.all([
    getRegion(countryCode),
    resolveTenantTheme(),
  ])

  if (!region) {
    notFound()
  }

  return (
    <FavoritesTemplate
      region={region}
      salesChannelId={tenantTheme.store.sales_channel_id}
    />
  )
}
