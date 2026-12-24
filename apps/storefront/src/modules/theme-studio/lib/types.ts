import type { StorefrontMarketplaceThemeConfig } from "@lib/theme-marketplace"
import type { ThemeSettings } from "@lib/theme-engine/contracts"

export type StudioThemeItem = Omit<
  StorefrontMarketplaceThemeConfig,
  "version" | "name" | "description"
> & {
  version: string
  name: string
  description: string
  default_settings: ThemeSettings
}

export type StudioCatalogProduct = {
  id: string
  handle: string
  title: string
  eyebrow: string | null
  image: string | null
  price: string | null
  originalPrice: string | null
  isSale: boolean
}

export type StudioCatalogCollection = {
  id: string
  handle: string
  title: string
}

export type StudioCatalog = {
  tenantSlug: string | null
  products: StudioCatalogProduct[]
  collections: StudioCatalogCollection[]
  total: number
  failed: boolean
}

export const EMPTY_STUDIO_CATALOG: StudioCatalog = {
  tenantSlug: null,
  products: [],
  collections: [],
  total: 0,
  failed: false,
}
