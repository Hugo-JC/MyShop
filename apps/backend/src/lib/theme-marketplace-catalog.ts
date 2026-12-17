export const MARKETPLACE_DEFAULT_CREATOR = "Hugo J.S Capolo"
export const PHASE_ONE_FREE_PRICE_AOA = 0

export type MarketplaceThemeCategory =
  | "Editorial & Alto Contraste"
  | "Luminoso & Comercial"
  | "Arquitetonico & Escuro"

export type MarketplaceThemeConfigEntry = {
  theme_id: string
  version: string
  name: string
  creator_name: string
  description: string
  price_aoa: number
  future_price_aoa: number
  price_label: string
  is_free: boolean
  billing_mode: "phase_1_free" | "paid"
  badge_label: string
  category: MarketplaceThemeCategory
  cover_image: string
  highlights: string[]
  preview_tags: string[]
  default_layout_variant: "full_bleed" | "ribbon_card" | "split_showcase"
}

/**
 * Configuracao central do Marketplace de Temas MyShop.
 * Fase 1: todos os temas publicados por Hugo J.S Capolo ficam gratuitos (0 Kz)
 * para aderencia direta, com o campo future_price_aoa preparado para fases comerciais futuras.
 */
export const THEME_MARKETPLACE_CATALOG: MarketplaceThemeConfigEntry[] = [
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
    is_free: true,
    billing_mode: "phase_1_free",
    badge_label: "Insignia Oficial",
    category: "Editorial & Alto Contraste",
    cover_image: "/images/themes/obsidian-noir.jpg",
    highlights: [
      "Hero em largura total com camada de contraste",
      "Badges de colecao e barra de anuncio superior",
      "Paleta WCAG AA validada automaticamente",
    ],
    preview_tags: ["Full Bleed Hero", "Outfit + DM", "Contraste AA"],
    default_layout_variant: "full_bleed",
  },
  {
    theme_id: "sky-blue",
    version: "1.0.0",
    name: "Sky Blue",
    creator_name: MARKETPLACE_DEFAULT_CREATOR,
    description:
      "Atmosfera luminosa em branco porcelana e azul cobalto inspirada em lojas DTC modernas, otimizada para conversao rapida e leitura cristalina no telemovel.",
    price_aoa: PHASE_ONE_FREE_PRICE_AOA,
    future_price_aoa: 19500,
    price_label: "Gratuito",
    is_free: true,
    billing_mode: "phase_1_free",
    badge_label: "Conversao Rapida",
    category: "Luminoso & Comercial",
    cover_image: "/images/themes/sky-blue.jpg",
    highlights: [
      "Cartao hero em arco com destaque para campanhas",
      "Cabecalho em 3 zonas com pesquisa imediata",
      "Ideal para moda, beleza, lifestyle e retalho geral",
    ],
    preview_tags: ["Ribbon Hero", "Plus Jakarta", "Mobile First"],
    default_layout_variant: "ribbon_card",
  },
  {
    theme_id: "slate-minimal",
    version: "1.0.0",
    name: "Slate Minimal",
    creator_name: MARKETPLACE_DEFAULT_CREATOR,
    description:
      "Estetica noturna em tons de ardosia com acento azul glacial, estrutura assimetrica em duas colunas e foco em produtos premium de engenharia, moda ou casa.",
    price_aoa: PHASE_ONE_FREE_PRICE_AOA,
    future_price_aoa: 29000,
    price_label: "Gratuito",
    is_free: true,
    billing_mode: "phase_1_free",
    badge_label: "Modo Escuro",
    category: "Arquitetonico & Escuro",
    cover_image: "/images/themes/slate-minimal.jpg",
    highlights: [
      "Hero dividido em showcase editorial 50/50",
      "Superficies escuras com leitura de alto contraste",
      "Cantos arquitetonicos e selo discreto de marca",
    ],
    preview_tags: ["Split Showcase", "Slate Dark", "Editorial"],
    default_layout_variant: "split_showcase",
  },
]

export type ThemeReleaseLike = {
  id?: string
  theme_id: string
  version: string
  name: string
  description?: string | null
  release_status?: string | null
  manifest?: Record<string, unknown> | null
  default_settings?: Record<string, unknown> | null
  default_sections?: Record<string, unknown> | unknown[] | null
}

export type MarketplaceThemeItem = MarketplaceThemeConfigEntry & {
  release_id: string | null
  release_status: string
  installed_on_active_store: boolean
  price_formatted: string
  default_settings: Record<string, unknown> | null
  default_sections: Record<string, unknown> | unknown[] | null
}

export function formatAoaPriceLabel(amountAoa: number, isFree: boolean): string {
  if (isFree || amountAoa <= 0) {
    return "0 Kz · Gratuito"
  }
  return `${new Intl.NumberFormat("pt-AO", { maximumFractionDigits: 0 }).format(amountAoa)} Kz`
}

export function getMarketplaceEntry(
  themeId: string
): MarketplaceThemeConfigEntry | undefined {
  return THEME_MARKETPLACE_CATALOG.find((item) => item.theme_id === themeId)
}

export function buildMarketplaceItems(
  releases: ThemeReleaseLike[],
  activeThemeId?: string | null
): MarketplaceThemeItem[] {
  const releaseById = new Map<string, ThemeReleaseLike>()
  for (const rel of releases) {
    if (!releaseById.has(rel.theme_id)) {
      releaseById.set(rel.theme_id, rel)
    }
  }

  const catalogIds = new Set(THEME_MARKETPLACE_CATALOG.map((c) => c.theme_id))

  const baseItems: MarketplaceThemeItem[] = THEME_MARKETPLACE_CATALOG.map(
    (entry) => {
      const release = releaseById.get(entry.theme_id)
      const isFree = entry.is_free || entry.price_aoa === 0
      return {
        ...entry,
        name: release?.name || entry.name,
        version: release?.version || entry.version,
        description: release?.description || entry.description,
        creator_name: entry.creator_name || MARKETPLACE_DEFAULT_CREATOR,
        release_id: release?.id ?? null,
        release_status: release?.release_status ?? "published",
        installed_on_active_store: Boolean(
          activeThemeId && activeThemeId === entry.theme_id
        ),
        price_formatted: formatAoaPriceLabel(entry.price_aoa, isFree),
        default_settings: release?.default_settings ?? null,
        default_sections: release?.default_sections ?? null,
      }
    }
  )

  // Include any additional custom releases persisted in DB outside the 3 core entries
  for (const rel of releases) {
    if (catalogIds.has(rel.theme_id)) continue
    baseItems.push({
      theme_id: rel.theme_id,
      version: rel.version,
      name: rel.name,
      creator_name: MARKETPLACE_DEFAULT_CREATOR,
      description:
        rel.description ||
        "Tema homologado para a arquitetura modular Mindshop.",
      price_aoa: PHASE_ONE_FREE_PRICE_AOA,
      future_price_aoa: PHASE_ONE_FREE_PRICE_AOA,
      price_label: "Gratuito",
      is_free: true,
      billing_mode: "phase_1_free",
      badge_label: "Comunidade",
      category: "Luminoso & Comercial",
      cover_image: `/images/themes/sky-blue.jpg`,
      highlights: ["Contrato estrutural Mindshop validado"],
      preview_tags: ["Oficial"],
      default_layout_variant: "ribbon_card",
      release_id: rel.id ?? null,
      release_status: rel.release_status ?? "published",
      installed_on_active_store: Boolean(
        activeThemeId && activeThemeId === rel.theme_id
      ),
      price_formatted: formatAoaPriceLabel(PHASE_ONE_FREE_PRICE_AOA, true),
      default_settings: rel.default_settings ?? null,
      default_sections: rel.default_sections ?? null,
    })
  }

  return baseItems
}
