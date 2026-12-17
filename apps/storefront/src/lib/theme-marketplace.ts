export const MARKETPLACE_DEFAULT_CREATOR = "Hugo J.S Capolo"
export const PHASE_ONE_FREE_PRICE_AOA = 0

export type StorefrontMarketplaceThemeConfig = {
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
  cover_image: string
  highlights: string[]
}

export const STOREFRONT_MARKETPLACE_CATALOG: StorefrontMarketplaceThemeConfig[] = [
  {
    theme_id: "obsidian-noir",
    version: "1.0.0",
    name: "Obsidian Noir",
    creator_name: MARKETPLACE_DEFAULT_CREATOR,
    description:
      "Tema insignia monocromatico de alto contraste com hero em largura total, tipografia Outfit + DM Sans e vitrine editorial para marcas urbanas e tecnologia.",
    price_aoa: PHASE_ONE_FREE_PRICE_AOA,
    future_price_aoa: 24500,
    price_label: "Gratuito",
    price_formatted: "0 Kz · Gratuito",
    is_free: true,
    billing_mode: "phase_1_free",
    cover_image: "/images/themes/obsidian-noir.jpg",
    highlights: [
      "Hero Full Bleed de alto contraste",
      "Badges e barra superior configuraveis",
      "Validacao automatica WCAG AA",
    ],
  },
  {
    theme_id: "sky-blue",
    version: "1.0.0",
    name: "Sky Blue",
    creator_name: MARKETPLACE_DEFAULT_CREATOR,
    description:
      "Atmosfera luminosa em branco porcelana e azul cobalto inspirada em lojas DTC modernas, otimizada para conversao rapida no telemovel.",
    price_aoa: PHASE_ONE_FREE_PRICE_AOA,
    future_price_aoa: 19500,
    price_label: "Gratuito",
    price_formatted: "0 Kz · Gratuito",
    is_free: true,
    billing_mode: "phase_1_free",
    cover_image: "/images/themes/sky-blue.jpg",
    highlights: [
      "Hero em arco luminoso (Ribbon Card)",
      "Cabecalho 3 zonas com pesquisa rapida",
      "Ideal para moda, beleza e retalho",
    ],
  },
  {
    theme_id: "slate-minimal",
    version: "1.0.0",
    name: "Slate Minimal",
    creator_name: MARKETPLACE_DEFAULT_CREATOR,
    description:
      "Estetica noturna em tons de ardosia com acento azul glacial, estrutura assimetrica em duas colunas e leitura premium.",
    price_aoa: PHASE_ONE_FREE_PRICE_AOA,
    future_price_aoa: 29000,
    price_label: "Gratuito",
    price_formatted: "0 Kz · Gratuito",
    is_free: true,
    billing_mode: "phase_1_free",
    cover_image: "/images/themes/slate-minimal.jpg",
    highlights: [
      "Hero editorial dividido em 2 colunas",
      "Superficies escuras com contraste limpo",
      "Selo discreto de marca Mindshop",
    ],
  },
]

export function getStorefrontMarketplaceMeta(
  themeId: string
): StorefrontMarketplaceThemeConfig {
  return (
    STOREFRONT_MARKETPLACE_CATALOG.find((item) => item.theme_id === themeId) ?? {
      theme_id: themeId,
      version: "1.0.0",
      name: themeId,
      creator_name: MARKETPLACE_DEFAULT_CREATOR,
      description: "Tema oficial validado pela arquitetura Mindshop.",
      price_aoa: PHASE_ONE_FREE_PRICE_AOA,
      future_price_aoa: PHASE_ONE_FREE_PRICE_AOA,
      price_label: "Gratuito",
      price_formatted: "0 Kz · Gratuito",
      is_free: true,
      billing_mode: "phase_1_free",
      cover_image: "/images/themes/sky-blue.jpg",
      highlights: ["Contrato WCAG AA e cabecalho em 3 zonas"],
    }
  )
}
