import {
  DEFAULT_SECTIONS,
  ENGINE_API_VERSION,
  SectionInstance,
  ThemeManifest,
  ThemeSettings,
} from "../contracts"

export const SLATE_MINIMAL_DEFAULT_SETTINGS: ThemeSettings = {
  brand: {
    store_name: "Atelier Nord",
    logo_url: null,
    tagline: "Alfaiataria urbana e objetos essenciais",
  },
  tokens: {
    bg_canvas: "#0F172A",
    bg_surface: "#1E293B",
    bg_subtle: "#1E293B",
    border_subtle: "#334155",
    fg_primary: "#F8FAFC",
    fg_muted: "#CBD5E1",
    accent_primary: "#38BDF8",
    accent_hover: "#0EA5E9",
    accent_soft: "#0C4A6E",
    accent_foreground: "#0F172A",
    announcement_bg: "#1E293B",
    announcement_fg: "#F8FAFC",
    border_radius_px: 4,
    font_pair: "outfit-dm",
  },
  announcement: {
    enabled: true,
    text: "Nova capsula monocromatica disponivel com entrega expressa",
    badge: "Capsula",
    href: "/mystore",
  },
  header: {
    nav_links: [
      { label: "MyStore", href: "/mystore" },
      { label: "Inverno", href: "/collections/winter-layers" },
      { label: "Basicos", href: "/collections/everyday-basics" },
      { label: "Devolucoes", href: "/returns" },
    ],
    show_search: true,
  },
  hero: {
    eyebrow: "Edicao Arquitetonica",
    badge: "Edicao Limitada",
    headline: "Silhuetas precisas em tons de ardosia",
    subheadline:
      "Cortes estruturados e materias-primas densas para compor um guarda-roupa funcional.",
    cta_label: "Ver Catalogo",
    cta_href: "/mystore",
    image_url: "/images/hero_slate_minimal_campaign_1796807809547.jpg",
    layout_variant: "split_showcase",
  },
  editorial: {
    title: "Curadoria tecnica sob medida",
    body: "Mesmo com atmosfera escura e elegante, a loja preserva integralmente o esqueleto Mindshop: barra superior limpa, cabecalho em 3 zonas, vitrine equilibrada e checkout seguro.",
    image_url: "/images/story_mindshop_craft_1796807809700.jpg",
  },
  footer: {
    show_mindshop_signature: true,
    copyright_owner: "Atelier Nord",
  },
}

export const SLATE_MINIMAL_THEME_PRESET: {
  manifest: ThemeManifest
  defaultSettings: ThemeSettings
  defaultSections: SectionInstance[]
} = {
  manifest: {
    id: "slate-minimal",
    name: "Slate Minimal",
    version: "1.0.0",
    engineApiVersion: ENGINE_API_VERSION,
    supportedPageTypes: [
      "home",
      "collection",
      "category",
      "product",
      "search",
      "cart",
    ],
    capabilities: [
      "announcement-bar",
      "three-zone-header",
      "wcag-aa-guardrails",
      "split-hero",
    ],
    previewImage: "/images/hero_slate_minimal_campaign_1796807809547.jpg",
  },
  defaultSettings: SLATE_MINIMAL_DEFAULT_SETTINGS,
  defaultSections: DEFAULT_SECTIONS,
}
