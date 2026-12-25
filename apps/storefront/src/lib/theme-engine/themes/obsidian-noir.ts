import {
  DEFAULT_SECTIONS,
  ENGINE_API_VERSION,
  SectionInstance,
  ThemeManifest,
  ThemeSettings,
} from "../contracts"

export const OBSIDIAN_NOIR_DEFAULT_SETTINGS: ThemeSettings = {
  brand: {
    store_name: "MyShop",
    logo_url: null,
    tagline: "Peças essenciais em preto e branco, sem ruído.",
  },
  tokens: {
    bg_canvas: "#FFFFFF",
    bg_surface: "#FFFFFF",
    bg_subtle: "#F5F5F4",
    border_subtle: "#E7E5E4",
    fg_primary: "#0A0A0A",
    fg_muted: "#57534E",
    accent_primary: "#0A0A0A",
    accent_hover: "#262626",
    accent_soft: "#F5F5F4",
    accent_foreground: "#FFFFFF",
    announcement_bg: "#0A0A0A",
    announcement_fg: "#FAFAF9",
    border_radius_px: 0,
    font_pair: "outfit-dm",
    section_spacing: "spacious",
    button_shape: "rounded",
    content_width: "wide",
  },
  announcement: {
    enabled: true,
    text: "Envio expresso em toda a coleção",
    badge: "Noir",
    href: "/mystore",
  },
  header: {
    nav_links: [
      { label: "MyStore", href: "/mystore" },
      { label: "Essenciais", href: "/collections/everyday-basics" },
      { label: "Inverno", href: "/collections/winter-layers" },
      { label: "Envios", href: "/shipping" },
    ],
    show_search: true,
  },
  hero: {
    eyebrow: "Coleção Noir",
    badge: "Nova estação",
    headline: "Menos ruído. Mais presença.",
    subheadline:
      "Peças essenciais em preto profundo e branco puro, pensadas para durar e combinar com tudo.",
    cta_label: "Ver coleção",
    cta_href: "/mystore",
    image_url: "/images/hero_myshop_abstract_cartoon.jpg",
    layout_variant: "full_bleed",
  },
  editorial: {
    title: "Feito para durar, desenhado para o dia a dia",
    body: "Cortes limpos, materiais honestos e uma paleta que nunca sai de moda. Cada peça é escolhida para viver muito tempo no seu armário.",
    image_url: "/images/hero_myshop_abstract_cartoon.jpg",
  },
  footer: {
    show_mindshop_signature: true,
    copyright_owner: "MyShop",
  },
}

export const OBSIDIAN_NOIR_THEME_PRESET: {
  manifest: ThemeManifest
  defaultSettings: ThemeSettings
  defaultSections: SectionInstance[]
} = {
  manifest: {
    id: "obsidian-noir",
    name: "Obsidian Noir",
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
      "full-bleed-hero",
      "high-contrast-noir",
      "wcag-aa-guardrails",
      "brand-story",
    ],
    previewImage: "/images/hero_myshop_abstract_cartoon.jpg",
  },
  defaultSettings: OBSIDIAN_NOIR_DEFAULT_SETTINGS,
  defaultSections: DEFAULT_SECTIONS,
}
