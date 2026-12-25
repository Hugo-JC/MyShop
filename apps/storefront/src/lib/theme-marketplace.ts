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
      "Tema galeria em preto e branco puro: hero de ponta a ponta, cantos retos, navegação em maiúsculas e grelha de produtos sem molduras.",
    price_aoa: PHASE_ONE_FREE_PRICE_AOA,
    future_price_aoa: 24500,
    price_label: "Gratuito",
    price_formatted: "0 Kz · Gratuito",
    is_free: true,
    billing_mode: "phase_1_free",
    cover_image: "/images/themes/obsidian-noir.jpg",
    highlights: [
      "Hero de ponta a ponta, sem cantos",
      "Grelha de produtos limpa, sem molduras",
      "Contraste WCAG AA validado",
    ],
  },
  {
    theme_id: "sky-blue",
    version: "1.0.0",
    name: "Sky Blue",
    creator_name: MARKETPLACE_DEFAULT_CREATOR,
    description:
      "Tema leve e amigável em branco e azul suave, com cantos arredondados, botões em pílula e muito espaço para os produtos respirarem no telemóvel.",
    price_aoa: PHASE_ONE_FREE_PRICE_AOA,
    future_price_aoa: 19500,
    price_label: "Gratuito",
    price_formatted: "0 Kz · Gratuito",
    is_free: true,
    billing_mode: "phase_1_free",
    cover_image: "/images/themes/sky-blue.jpg",
    highlights: [
      "Hero em cartão arredondado e centrado",
      "Cores suaves e botões em pílula",
      "Ideal para moda, beleza e lifestyle",
    ],
  },
  {
    theme_id: "slate-minimal",
    version: "1.0.0",
    name: "Slate Minimal",
    creator_name: MARKETPLACE_DEFAULT_CREATOR,
    description:
      "Tema escuro em grafite e creme com títulos em serifa, cantos quase retos e hero assimétrico para marcas premium de moda, casa ou design.",
    price_aoa: PHASE_ONE_FREE_PRICE_AOA,
    future_price_aoa: 29000,
    price_label: "Gratuito",
    price_formatted: "0 Kz · Gratuito",
    is_free: true,
    billing_mode: "phase_1_free",
    cover_image: "/images/themes/slate-minimal.jpg",
    highlights: [
      "Hero assimétrico com imagem alta",
      "Grafite quente com acento creme",
      "Títulos em serifa editorial",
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
