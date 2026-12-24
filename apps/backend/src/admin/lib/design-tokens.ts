export type HeroLayoutVariant = "ribbon_card" | "full_bleed" | "split_showcase"
export type FontPairId = "plus-jakarta-dm" | "outfit-dm" | "playfair-source"

export type ElementStyle = {
  color?: string
  font_size?: number
  weight?: 400 | 500 | 600 | 700 | 800
  align?: "left" | "center" | "right"
  font?: "display" | "body"
  uppercase?: boolean
  italic?: boolean
}

export type ElementStyleMap = Record<string, ElementStyle>

export type ThemeSettingsShape = {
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
    section_spacing?: "compact" | "comfortable" | "spacious"
    button_shape?: "rounded" | "pill"
    content_width?: "normal" | "wide"
  }
  announcement: {
    enabled: boolean
    text: string
    badge?: string
    href?: string
  }
  header: {
    nav_links: { label: string; href: string }[]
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
  /** Per-element overrides set from the visual editor (texts, buttons…). */
  elements?: ElementStyleMap
}

export type ValidationCheck = {
  code: string
  category: string
  label: string
  passed: boolean
  detail: string
  severity: "blocking" | "warning"
}

export type ValidationReport = {
  is_valid: boolean
  score: number
  checks: ValidationCheck[]
  errors: string[]
}

export type AdminThemeRelease = {
  id: string
  theme_id: string
  version: string
  name: string
  description: string | null
  default_settings?: ThemeSettingsShape | null
  default_sections?: Record<string, unknown>[] | { items?: Record<string, unknown>[] } | null
}

export type AdminPublication = {
  id: string
  publication_number: number
  theme_id: string
  theme_version: string
  published_by: string
  published_at: string
}

export type AdminMystoreStore = {
  id: string
  name: string
  slug: string
  status: "active" | "suspended"
  primary_domain: string
  sales_channel_id?: string | null
  default_country_code?: string | null
  installation: {
    id: string
    theme_id: string
    theme_version: string
    published_revision: number
    settings_json: ThemeSettingsShape
    draft_settings_json: ThemeSettingsShape
    sections_json: Record<string, unknown>[] | { items?: Record<string, unknown>[] }
    draft_sections_json:
      | Record<string, unknown>[]
      | { items?: Record<string, unknown>[] }
    validation_report: ValidationReport | null
  } | null
  publications: AdminPublication[]
}

export type MarketplaceThemeItem = {
  theme_id: string
  version: string
  name: string
  creator_name: string
  description: string
  price_aoa: number
  future_price_aoa: number
  price_label: string
  price_formatted: string
  is_free: boolean
  billing_mode: "phase_1_free" | "paid"
  badge_label: string
  category: string
  cover_image: string
  highlights: string[]
  preview_tags: string[]
  default_layout_variant: HeroLayoutVariant
  release_id: string | null
  release_status: string
  installed_on_active_store: boolean
  default_settings: ThemeSettingsShape | null
}


export const STOREFRONT_BASE_URL =
  import.meta.env?.VITE_STOREFRONT_URL || "http://localhost:3000"

export const RESERVED_SLUGS = new Set([
  "myshop",
  "mystore",
  "lndpage",
  "loja-nao-encontrada",
  "not-found",
  "admin",
  "api",
  "app",
  "auth",
  "checkout",
  "login",
  "register",
  "dashboard",
  "account",
  "settings",
])

export function slugifyAdminInput(raw: string): string {
  const clean = raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
  if (!clean) return ""
  return RESERVED_SLUGS.has(clean) ? `loja-${clean}` : clean
}

export function normalizeAdminNameKey(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, " ")
}

export function validateAdminSlug(raw: string): {
  valid: boolean
  reason: string | null
  hasUppercase: boolean
  suggested: string
} {
  const trimmed = raw.trim()
  const suggested = slugifyAdminInput(trimmed)
  if (!trimmed) {
    return {
      valid: false,
      reason: "Informe o slug da rota em letras minúsculas.",
      hasUppercase: false,
      suggested,
    }
  }
  if (/[A-Z]/.test(trimmed)) {
    return {
      valid: false,
      reason: `O slug/URL aceita apenas letras minúsculas (ex: ${suggested || "capshop"}). O nome da loja pode ter maiúsculas (ex: CapShop), mas a URL e pesquisa usam minúsculas.`,
      hasUppercase: true,
      suggested,
    }
  }
  if (RESERVED_SLUGS.has(trimmed)) {
    return {
      valid: false,
      reason: `O slug '${trimmed}' é reservado pela plataforma MyShop.`,
      hasUppercase: false,
      suggested: suggested || "loja-comercial",
    }
  }
  if (
    trimmed.length < 2 ||
    trimmed.length > 48 ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(trimmed)
  ) {
    return {
      valid: false,
      reason:
        "Use apenas letras minúsculas, números e hífens internos (2 a 48 caracteres).",
      hasUppercase: false,
      suggested,
    }
  }
  return {
    valid: true,
    reason: null,
    hasUppercase: false,
    suggested: trimmed,
  }
}

export function formatAoaCurrency(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0
  return `${new Intl.NumberFormat("pt-AO", {
    maximumFractionDigits: 0,
  }).format(safe)} Kz`
}

export function unwrapSectionsList(
  raw:
    | Record<string, unknown>[]
    | { items?: Record<string, unknown>[] }
    | null
    | undefined
): Record<string, unknown>[] {
  if (!raw) return []
  if (Array.isArray(raw)) return raw
  if (typeof raw === "object" && Array.isArray(raw.items)) {
    return raw.items
  }
  return []
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result)
      } else {
        reject(new Error("Não foi possível ler o ficheiro selecionado."))
      }
    }
    reader.onerror = () =>
      reject(new Error("Erro ao processar o ficheiro de imagem."))
    reader.readAsDataURL(file)
  })
}
