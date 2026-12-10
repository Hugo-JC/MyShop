import { getRegion } from "@lib/data/regions"
import FavoritesTemplate from "@modules/favorites/templates"
import { Metadata } from "next"
import { notFound } from "next/navigation"

export const metadata: Metadata = {
  title: "Favoritos | MyStore",
  description: "Veja e gerencie os seus produtos favoritos na MyStore.",
}

export default async function FavoritesPage(props: {
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await props.params
  const region = await getRegion(countryCode)

  if (!region) {
    notFound()
  }

  return <FavoritesTemplate region={region} />
}
