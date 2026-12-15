import {
  listOfficialThemes,
  listAdminTenantStores,
  getActiveTenantIdentifier,
} from "@lib/data/themes"
import { mockMyStoreFetch } from "@lib/mock-mystore"
import type {
  AdminMyshopStoreDTO,
  AdminThemeReleaseDTO,
} from "@lib/data/themes"
import StudioWorkbench from "@modules/theme-studio/components/studio-workbench"
import { Metadata } from "next"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Estudio de Temas | Mindshop",
  description:
    "Gerencie multiplos lojistas, personalize o tema Sky Blue e valide regras estruturais e WCAG AA da Mindshop.",
  robots: { index: false, follow: false },
}

export default async function ThemeStudioPage(props: {
  params: Promise<{ countryCode: string }>
  searchParams?: Promise<{ tenant?: string }>
}) {
  const { countryCode } = await props.params
  const search = props.searchParams ? await props.searchParams : {}
  const activeIdentifier = await getActiveTenantIdentifier()

  let stores: AdminMyshopStoreDTO[] = []
  let themes: AdminThemeReleaseDTO[] = []

  try {
    ;[stores, themes] = await Promise.all([
      listAdminTenantStores(),
      listOfficialThemes(),
    ])
  } catch {
    const [mockStoresRes, mockThemesRes] = await Promise.all([
      mockMyStoreFetch<{ stores: AdminMyshopStoreDTO[] }>("/admin/mystore/stores"),
      mockMyStoreFetch<{ themes: AdminThemeReleaseDTO[] }>("/admin/mystore/themes"),
    ])
    stores = mockStoresRes.stores ?? []
    themes = mockThemesRes.themes ?? []
  }

  return (
    <StudioWorkbench
      countryCode={countryCode}
      initialStores={stores}
      themes={themes}
      initialTenantSlug={search.tenant || activeIdentifier.tenant}
    />
  )
}
