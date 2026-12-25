import {
  listOfficialThemes,
  listAdminTenantStores,
  getActiveTenantIdentifier,
} from "@lib/data/themes"
import { loadStudioCatalog } from "@lib/data/studio-catalog"
import { mockMyStoreFetch, shouldUseMockMyStore } from "@lib/mock-mystore"
import { readConnectedApps } from "@lib/mcp-apps-cookie"
import { probeMcpServer, toMcpEndpointUrl } from "@lib/mcp-status"
import { getSiteOrigin } from "@lib/util/site"
import type {
  AdminMyshopStoreDTO,
  AdminThemeReleaseDTO,
} from "@lib/data/themes"
import StudioWorkbench from "@modules/theme-studio/components/studio-workbench"
import { Metadata } from "next"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Temas | MyShop",
  description:
    "Personalize a identidade visual da sua loja: paleta de cores, tipografia, conteúdos e pré-visualização em tempo real, com validação WCAG AA.",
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
  } catch (error) {
    if (!shouldUseMockMyStore()) {
      throw error
    }
    const [mockStoresRes, mockThemesRes] = await Promise.all([
      mockMyStoreFetch<{ stores: AdminMyshopStoreDTO[] }>("/admin/mystore/stores"),
      mockMyStoreFetch<{ themes: AdminThemeReleaseDTO[] }>("/admin/mystore/themes"),
    ])
    stores = mockStoresRes.stores ?? []
    themes = mockThemesRes.themes ?? []
  }

  const requestedTenant = search.tenant || activeIdentifier.tenant
  const tenantSlug = stores.some((store) => store.slug === requestedTenant)
    ? requestedTenant
    : stores[0]?.slug || requestedTenant
  let origin = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"
  try {
    origin = await getSiteOrigin()
  } catch {
    // Falls back to the configured base URL when headers are unavailable.
  }

  const [connectedApps, mcpStatus, catalog] = await Promise.all([
    readConnectedApps(),
    probeMcpServer(tenantSlug),
    loadStudioCatalog({ tenantSlug, countryCode }).catch(() => null),
  ])

  return (
    <StudioWorkbench
      countryCode={countryCode}
      initialStores={stores}
      themes={themes}
      initialTenantSlug={tenantSlug}
      initialConnectedApps={connectedApps}
      initialMcpStatus={mcpStatus}
      mcpUrl={toMcpEndpointUrl(origin)}
      catalog={catalog}
    />
  )
}
