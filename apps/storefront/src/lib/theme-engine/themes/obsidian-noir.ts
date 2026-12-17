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
    tagline: "Design monocromatico de alto impacto e curadoria essencial.",
  },
  tokens: {
    bg_canvas: "#FFFFFF",
    bg_surface: "#FFFFFF",
    bg_subtle: "#F4F4F5",
    border_subtle: "#E4E4E7",
    fg_primary: "#09090B",
    fg_muted: "#52525B",
    accent_primary: "#09090B",
    accent_hover: "#27272A",
    accent_soft: "#F4F4F5",
    accent_foreground: "#FFFFFF",
    announcement_bg: "#09090B",
    announcement_fg: "#FFFFFF",
    border_radius_px: 16,
    font_pair: "outfit-dm",
  },
  announcement: {
    enabled: true,
    text: "MYSHOP NOIR · Envio expresso em toda a colecao monocromatica",
    badge: "Envio Expresso",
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
    eyebrow: "Edicao Obsidian Noir",
    badge: "Colecao Oficial",
    headline: "Essenciais urbanos em preto profundo e branco puro",
    subheadline:
      "Silhuetas de alto contraste, entrega imediata e identidade visual criada sobre a arquitetura modular MyShop.",
    cta_label: "Explorar Colecao",
    cta_href: "/mystore",
    image_url: "/images/hero_myshop_abstract_cartoon.jpg",
    layout_variant: "full_bleed",
  },
  editorial: {
    title: "Contraste absoluto com leveza no dia a dia",
    body: "A identidade Obsidian Noir equilibra blocos em preto absoluto e branco galeria para destacar cada peca do catalogo sem ruido visual, mantendo navegacao instantanea e compra direta.",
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
