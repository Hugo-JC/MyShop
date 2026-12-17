import {
  DEFAULT_SECTIONS,
  ENGINE_API_VERSION,
  SectionInstance,
  ThemeManifest,
  ThemeSettings,
} from "../contracts"

export const SKY_BLUE_DEFAULT_SETTINGS: ThemeSettings = {
  brand: {
    store_name: "Aurora Cove",
    logo_url: null,
    tagline: "Essenciais modernos com curadoria limpa",
  },
  tokens: {
    bg_canvas: "#FFFFFF",
    bg_surface: "#FFFFFF",
    bg_subtle: "#F8FAFC",
    border_subtle: "#E2E8F0",
    fg_primary: "#0F172A",
    fg_muted: "#64748B",
    accent_primary: "#2563EB",
    accent_hover: "#1D4ED8",
    accent_soft: "#EEF2FF",
    accent_foreground: "#FFFFFF",
    announcement_bg: "#FFFFFF",
    announcement_fg: "#0F172A",
    border_radius_px: 12,
    font_pair: "plus-jakarta-dm",
  },
  announcement: {
    enabled: true,
    text: "Bem-vindo a nossa loja",
    badge: "Novidade",
    href: "/mystore",
  },
  header: {
    nav_links: [
      { label: "MyStore", href: "/mystore" },
      { label: "Essenciais", href: "/collections/everyday-basics" },
      { label: "Verao", href: "/collections/summer-essentials" },
      { label: "Envios", href: "/shipping" },
    ],
    show_search: true,
  },
  hero: {
    eyebrow: "Colecao Sky Blue",
    badge: "Entrega em Angola",
    headline: "Navegue pelos nossos produtos mais recentes",
    subheadline:
      "Design limpo, foco total no catalogo e checkout rapido sobre a arquitetura fixa Mindshop.",
    cta_label: "Ver tudo",
    cta_href: "/mystore",
    image_url: "/images/hero_sky_blue_wave.jpg",
    layout_variant: "ribbon_card",
  },
  editorial: {
    title: "Curadoria duradoura sobre identidade consistente",
    body: "Cada loja Sky Blue combina atmosfera luminosa em branco e azul cobalto com a estrutura fixa Mindshop para oferecer leitura instantanea e compra sem friccao.",
    image_url: "/images/story_mindshop_craft_1796807809700.jpg",
  },
  footer: {
    show_mindshop_signature: true,
    copyright_owner: "Aurora Cove",
  },
}

export const SKY_BLUE_THEME_PRESET: {
  manifest: ThemeManifest
  defaultSettings: ThemeSettings
  defaultSections: SectionInstance[]
} = {
  manifest: {
    id: "sky-blue",
    name: "Sky Blue",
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
      "ribbon-hero",
      "wcag-aa-guardrails",
      "brand-story",
    ],
    previewImage: "/images/hero_sky_blue_wave.jpg",
  },
  defaultSettings: SKY_BLUE_DEFAULT_SETTINGS,
  defaultSections: DEFAULT_SECTIONS,
}
