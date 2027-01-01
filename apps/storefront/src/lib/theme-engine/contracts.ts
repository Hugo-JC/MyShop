export const ENGINE_API_VERSION = "1.0"

export const ALLOWED_FONT_PAIRS = [
  "plus-jakarta-dm",
  "outfit-dm",
  "playfair-source",
] as const

export type FontPairId = (typeof ALLOWED_FONT_PAIRS)[number]

export const FONT_PAIR_CONFIG: Record<
  FontPairId,
  { label: string; display: string; body: string }
> = {
  "plus-jakarta-dm": {
    label: "Plus Jakarta Sans + DM Sans",
    display: "var(--font-plus-jakarta), sans-serif",
    body: "var(--font-dm-sans), sans-serif",
  },
  "outfit-dm": {
    label: "Outfit + DM Sans",
    display: "var(--font-outfit), sans-serif",
    body: "var(--font-dm-sans), sans-serif",
  },
  "playfair-source": {
    label: "Playfair Display + Source Serif 4",
    display: "var(--font-playfair), serif",
    body: "var(--font-source-serif), serif",
  },
}

export const ALLOWED_SECTION_TYPES = [
  "hero_banner",
  "featured_collections",
  "brand_story",
] as const

export type SectionType = (typeof ALLOWED_SECTION_TYPES)[number]

export type NavLinkItem = {
  label: string
  href: string
}

export type HeroLayoutVariant = "ribbon_card" | "full_bleed" | "split_showcase"

export const ELEMENT_ALIGNMENTS = ["left", "center", "right"] as const
export type ElementAlignment = (typeof ELEMENT_ALIGNMENTS)[number]

export const ELEMENT_FONTS = ["display", "body"] as const
export type ElementFont = (typeof ELEMENT_FONTS)[number]

export const ELEMENT_WEIGHTS = [400, 500, 600, 700, 800] as const
export type ElementWeight = (typeof ELEMENT_WEIGHTS)[number]

export type ElementStyle = {
  color?: string
  font_size?: number
  weight?: ElementWeight
  align?: ElementAlignment
  font?: ElementFont
  uppercase?: boolean
  italic?: boolean
}

export type ElementStyleMap = Record<string, ElementStyle>

export const SECTION_SPACING_OPTIONS = [
  "compact",
  "comfortable",
  "spacious",
] as const
export type SectionSpacing = (typeof SECTION_SPACING_OPTIONS)[number]

export const BUTTON_SHAPE_OPTIONS = ["rounded", "pill"] as const
export type ButtonShape = (typeof BUTTON_SHAPE_OPTIONS)[number]

export const CONTENT_WIDTH_OPTIONS = ["normal", "wide"] as const
export type ContentWidth = (typeof CONTENT_WIDTH_OPTIONS)[number]

export type ThemeSettings = {
  brand: {
    store_name: string
    logo_url?: string | null
    tagline?: string
  }
  tokens: {
    bg_canvas: string
    bg_surface: string
    bg_subtle: string
    border_subtle: string
    fg_primary: string
    fg_muted: string
    accent_primary: string
    accent_hover: string
    accent_soft: string
    accent_foreground: string
    announcement_bg: string
    announcement_fg: string
    border_radius_px: number
    font_pair: FontPairId
    section_spacing?: SectionSpacing
    button_shape?: ButtonShape
    content_width?: ContentWidth
  }
  announcement: {
    enabled: boolean
    text: string
    badge?: string
    href?: string
  }
  header: {
    nav_links: NavLinkItem[]
    show_search: boolean
  }
  hero: {
    eyebrow: string
    badge?: string
    headline: string
    subheadline: string
    cta_label: string
    cta_href: string
    image_url: string
    layout_variant: HeroLayoutVariant
  }
  editorial: {
    title: string
    body: string
    image_url: string
  }
  footer: {
    show_mindshop_signature: true
    copyright_owner: string
  }
  /** Per-element overrides created from the visual editor (texts, buttons). */
  elements?: ElementStyleMap
}

export type SectionInstance = {
  id: string
  type: SectionType
  enabled: boolean
  settings: Record<string, unknown>
}

export type ThemeManifest = {
  id: string
  name: string
  version: string
  engineApiVersion: string
  supportedPageTypes: string[]
  capabilities: string[]
  previewImage?: string
}

export type ValidationCheckResult = {
  code: string
  category: "anatomy" | "accessibility" | "palette" | "typography" | "brand"
  label: string
  passed: boolean
  detail: string
  severity: "blocking" | "warning"
}

export type ThemeValidationReport = {
  is_valid: boolean
  score: number
  checks: ValidationCheckResult[]
  errors: string[]
}

export type ResolvedTenantTheme = {
  store: {
    id: string
    name: string
    slug: string
    primary_domain: string
    sales_channel_id: string | null
    whatsapp_phone?: string | null
    checkout_mode?: "whatsapp" | "full"
  }
  theme: {
    theme_id: string
    theme_version: string
    published_revision: number
    manifest: ThemeManifest | null
    settings: ThemeSettings
    sections: SectionInstance[]
  }
}

export const DEFAULT_SECTIONS: SectionInstance[] = [
  {
    id: "sec_hero_main",
    type: "hero_banner",
    enabled: true,
    settings: { density: "spacious" },
  },
  {
    id: "sec_featured_collections",
    type: "featured_collections",
    enabled: true,
    settings: { max_collections: 3, columns: 3 },
  },
  {
    id: "sec_brand_story",
    type: "brand_story",
    enabled: true,
    settings: { alignment: "split" },
  },
]
