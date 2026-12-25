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
    bg_canvas: "#141414",
    bg_surface: "#1A1A1A",
    bg_subtle: "#1F1F1F",
    border_subtle: "#2B2B2B",
    fg_primary: "#F3F1EC",
    fg_muted: "#A8A49C",
    accent_primary: "#E9E4DA",
    accent_hover: "#D8D2C6",
    accent_soft: "#262420",
    accent_foreground: "#141414",
    announcement_bg: "#1F1F1F",
    announcement_fg: "#F3F1EC",
    border_radius_px: 2,
    font_pair: "playfair-source",
    section_spacing: "spacious",
    button_shape: "rounded",
    content_width: "wide",
  },
  announcement: {
    enabled: true,
    text: "Nova cápsula em grafite com entrega expressa",
    badge: "Cápsula",
    href: "/mystore",
  },
  header: {
    nav_links: [
      { label: "MyStore", href: "/mystore" },
      { label: "Inverno", href: "/collections/winter-layers" },
      { label: "Básicos", href: "/collections/everyday-basics" },
      { label: "Devoluções", href: "/returns" },
    ],
    show_search: true,
  },
  hero: {
    eyebrow: "Edição Arquitetónica",
    badge: "Edição limitada",
    headline: "Forma precisa, materiais densos",
    subheadline:
      "Cortes estruturados e tons de grafite para um guarda-roupa sóbrio e funcional.",
    cta_label: "Ver catálogo",
    cta_href: "/mystore",
    image_url: "/images/hero_slate_minimal_campaign_1796807809547.jpg",
    layout_variant: "split_showcase",
  },
  editorial: {
    title: "O detalhe está no que fica de fora",
    body: "Linhas retas, acabamentos discretos e materiais que ganham carácter com o tempo. Uma loja escura, calma e fácil de percorrer.",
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
