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
