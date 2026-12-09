import {
  ENGINE_API_VERSION,
  SectionInstance,
  ThemeManifest,
  ThemeSettings,
} from "./contracts"
import { OBSIDIAN_NOIR_THEME_PRESET } from "./themes/obsidian-noir"
import { SKY_BLUE_THEME_PRESET } from "./themes/sky-blue"
import { SLATE_MINIMAL_THEME_PRESET } from "./themes/slate-minimal"

export type RegisteredThemeEntry = {
  manifest: ThemeManifest
  defaultSettings: ThemeSettings
  defaultSections: SectionInstance[]
}

const MODULAR_THEMES: RegisteredThemeEntry[] = [
  OBSIDIAN_NOIR_THEME_PRESET,
  SKY_BLUE_THEME_PRESET,
  SLATE_MINIMAL_THEME_PRESET,
]

export const THEME_REGISTRY: Record<string, RegisteredThemeEntry> =
  Object.fromEntries(
    MODULAR_THEMES.map((entry) => [
      `${entry.manifest.id}@${entry.manifest.version}`,
      entry,
    ])
  )

export function listRegisteredThemes(): RegisteredThemeEntry[] {
  return MODULAR_THEMES.filter(
    (entry) => entry.manifest.engineApiVersion === ENGINE_API_VERSION
  )
}

export function getRegisteredTheme(
  themeId: string,
  version: string
): RegisteredThemeEntry | null {
  const key = `${themeId}@${version}`
  const entry = THEME_REGISTRY[key]
  if (!entry) return null
  if (entry.manifest.engineApiVersion !== ENGINE_API_VERSION) return null
  return entry
}
