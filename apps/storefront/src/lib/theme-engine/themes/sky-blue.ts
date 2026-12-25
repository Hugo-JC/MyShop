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
    tagline: "Essenciais leves para todos os dias",
  },
  tokens: {
    bg_canvas: "#FFFFFF",
    bg_surface: "#FFFFFF",
    bg_subtle: "#F3F6FA",
    border_subtle: "#E3E8EF",
    fg_primary: "#0E1726",
    fg_muted: "#5B6576",
    accent_primary: "#2F5FD0",
    accent_hover: "#2550B5",
    accent_soft: "#EAF0FB",
    accent_foreground: "#FFFFFF",
    announcement_bg: "#EAF0FB",
    announcement_fg: "#1E3A7A",
    border_radius_px: 14,
    font_pair: "plus-jakarta-dm",
    section_spacing: "comfortable",
    button_shape: "pill",
    content_width: "normal",
  },
  announcement: {
    enabled: true,
    text: "Entrega grátis em Luanda a partir de 25.000 Kz",
    badge: "Novidade",
    href: "/mystore",
  },
  header: {
    nav_links: [
      { label: "MyStore", href: "/mystore" },
      { label: "Essenciais", href: "/collections/everyday-basics" },
      { label: "Verão", href: "/collections/summer-essentials" },
      { label: "Envios", href: "/shipping" },
    ],
    show_search: true,
  },
  hero: {
    eyebrow: "Coleção Sky",
    badge: "Entrega em Angola",
    headline: "Essenciais leves para todos os dias",
    subheadline:
      "Peças confortáveis, cores calmas e compra rápida no telemóvel.",
    cta_label: "Ver tudo",
    cta_href: "/mystore",
    image_url: "/images/hero_sky_blue_wave.jpg",
    layout_variant: "ribbon_card",
  },
  editorial: {
    title: "Simples de escolher, bom de usar",
    body: "Selecionamos poucas peças, bem feitas, em tons suaves que combinam entre si. Menos decisões, mais tempo para o que importa.",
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
