import { z } from "@medusajs/framework/zod"

export const ENGINE_API_VERSION = "1.0"

export const ALLOWED_FONT_PAIRS = [
  "plus-jakarta-dm",
  "outfit-dm",
  "playfair-source",
] as const

export const ALLOWED_SECTION_TYPES = [
  "hero_banner",
  "featured_collections",
  "brand_story",
] as const

export const REQUIRED_STRUCTURAL_ORDER = [
  "hero_banner",
  "featured_collections",
] as const

const hexColorSchema = z
  .string()
  .regex(/^#[0-9A-Fa-f]{6}$/, "Color must be a 6-digit hex value")

const safeTextSchema = (maxLen: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(maxLen)
    .refine(
      (val) => !/[<>]|javascript:|expression\(|@import/i.test(val),
      "Unsafe markup or CSS injection is not allowed"
    )

const optionalSafeTextSchema = (maxLen: number) =>
  z
    .string()
    .trim()
    .max(maxLen)
    .refine(
      (val) => !/[<>]|javascript:|expression\(|@import/i.test(val),
      "Unsafe markup or CSS injection is not allowed"
    )
    .optional()

const isSafeAssetUrl = (val: string): boolean => {
  if (val.startsWith("/") && !val.startsWith("//")) {
    return !/[<>]|javascript:|data:|vbscript:/i.test(val)
  }
  try {
    const parsed = new URL(val)
    return parsed.protocol === "https:" || parsed.protocol === "http:"
  } catch {
    return false
  }
}

const safeAssetUrlSchema = (maxLen: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(maxLen)
    .refine(isSafeAssetUrl, "Asset URL must be a relative path or http/https URL")

export const NavLinkSchema = z.object({
  label: safeTextSchema(20),
  href: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .refine(
      (val) => val.startsWith("/") && !val.startsWith("//"),
      "Nav link must be a relative path"
    ),
})

export const ThemeSettingsSchema = z.object({
  brand: z.object({
    store_name: safeTextSchema(32),
    logo_url: safeAssetUrlSchema(300).nullable().optional(),
    tagline: safeTextSchema(60).optional(),
  }),
  tokens: z.object({
    bg_canvas: hexColorSchema,
    bg_surface: hexColorSchema,
    bg_subtle: hexColorSchema,
    border_subtle: hexColorSchema,
    fg_primary: hexColorSchema,
    fg_muted: hexColorSchema,
    accent_primary: hexColorSchema,
    accent_hover: hexColorSchema,
    accent_soft: hexColorSchema,
    accent_foreground: hexColorSchema,
    announcement_bg: hexColorSchema,
    announcement_fg: hexColorSchema,
    border_radius_px: z.number().int().min(0).max(16),
    font_pair: z.enum(ALLOWED_FONT_PAIRS),
    section_spacing: z.enum(["compact", "comfortable", "spacious"]).optional(),
    button_shape: z.enum(["rounded", "pill"]).optional(),
    content_width: z.enum(["normal", "wide"]).optional(),
  }),
  announcement: z.object({
    enabled: z.boolean(),
    text: safeTextSchema(80),
    badge: optionalSafeTextSchema(24),
    href: z
      .string()
      .trim()
      .max(120)
      .refine(
        (val) => val === "" || (val.startsWith("/") && !val.startsWith("//")),
        "Invalid link"
      )
      .optional(),
  }),
  header: z.object({
    nav_links: z.array(NavLinkSchema).min(3).max(5),
    show_search: z.boolean(),
  }),
  hero: z.object({
    eyebrow: safeTextSchema(40),
    badge: optionalSafeTextSchema(32),
    headline: safeTextSchema(72),
    subheadline: safeTextSchema(140),
    cta_label: safeTextSchema(24),
    cta_href: z
      .string()
      .trim()
      .min(1)
      .max(120)
      .refine(
        (val) => val.startsWith("/") && !val.startsWith("//"),
        "CTA href must be relative"
      ),
    image_url: safeAssetUrlSchema(400),
    layout_variant: z.enum(["ribbon_card", "full_bleed", "split_showcase"]),
  }),
  editorial: z.object({
    title: safeTextSchema(64),
    body: safeTextSchema(280),
    image_url: safeAssetUrlSchema(400),
  }),
  footer: z.object({
    show_mindshop_signature: z.literal(true),
    copyright_owner: safeTextSchema(48),
  }),
  elements: z
    .record(
      z.string().regex(/^[a-z0-9_.]+$/, "Invalid element key"),
      z.object({
        color: hexColorSchema.optional(),
        font_size: z.number().finite().min(8).max(120).optional(),
        weight: z.union([
          z.literal(400),
          z.literal(500),
          z.literal(600),
          z.literal(700),
          z.literal(800),
        ]).optional(),
        align: z.enum(["left", "center", "right"]).optional(),
        font: z.enum(["display", "body"]).optional(),
        uppercase: z.boolean().optional(),
        italic: z.boolean().optional(),
      })
    )
    .refine(
      (obj) => Object.keys(obj).length <= 32 && JSON.stringify(obj).length <= 4096,
      "Element style overrides are too large"
    )
    .optional(),
})

const FORBIDDEN_SETTING_KEYS = new Set(["__proto__", "constructor", "prototype"])

export function isSafeSectionSettings(value: unknown, depth = 0): boolean {
  if (depth > 4) {
    return false
  }
  if (value === null || typeof value === "boolean" || typeof value === "number") {
    return typeof value !== "number" || Number.isFinite(value)
  }
  if (typeof value === "string") {
    if (value.length > 500) {
      return false
    }
    return !/[<>]|javascript:|vbscript:|expression\(|@import/i.test(value)
  }
  if (Array.isArray(value)) {
    if (value.length > 32) {
      return false
    }
    return value.every((item) => isSafeSectionSettings(item, depth + 1))
  }
  if (typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
    if (entries.length > 32) {
      return false
    }
    return entries.every(
      ([k, v]) => !FORBIDDEN_SETTING_KEYS.has(k) && isSafeSectionSettings(v, depth + 1)
    )
  }
  return false
}

export const SectionInstanceSchema = z.object({
  id: safeTextSchema(48),
  type: z.enum(ALLOWED_SECTION_TYPES),
  enabled: z.boolean(),
  settings: z
    .record(z.string(), z.unknown())
    .refine(
      (obj) => {
        try {
          if (JSON.stringify(obj).length > 4096) return false
        } catch {
          return false
        }
        return isSafeSectionSettings(obj, 0)
      },
      "Configuracoes da secao invalidas ou com conteudo nao permitido."
    ),
})

export const ThemeSectionsSchema = z.array(SectionInstanceSchema).min(2).max(4)

export type ThemeSettings = z.infer<typeof ThemeSettingsSchema>
export type SectionInstance = z.infer<typeof SectionInstanceSchema>

export type ValidationCheckResult = {
  code: string
  category: "anatomy" | "accessibility" | "palette" | "typography" | "brand"
  label: string
  passed: boolean
  detail: string
  severity: "blocking" | "warning"
}

export type ThemeValidationReport = {
  is_valid: boolean
  score: number
  checks: ValidationCheckResult[]
  errors: string[]
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "")
  const num = parseInt(clean, 16)
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255]
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((channel) => {
    const s = channel / 255
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function computeContrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(fgHex)
  const l2 = relativeLuminance(bgHex)
  const lighter = Math.max(l1, l2)
  const darker = Math.min(l1, l2)
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2))
}

export function computeHslSaturation(hex: string): number {
  const [rRaw, gRaw, bRaw] = hexToRgb(hex)
  const r = rRaw / 255
  const g = gRaw / 255
  const b = bRaw / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const d = max - min
  if (d === 0) return 0
  const l = (max + min) / 2
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  return Number((s * 100).toFixed(1))
}

export function unwrapSections(input: unknown): unknown {
  if (
    input &&
    typeof input === "object" &&
    !Array.isArray(input) &&
    "items" in input
  ) {
    return (input as { items: unknown }).items
  }
  return input
}

export function wrapSections(sections: SectionInstance[]): Record<string, unknown> {
  return { items: sections }
}

export function validateMindshopTheme(
  settingsInput: unknown,
  sectionsInput: unknown
): {
  valid: boolean
  settings?: ThemeSettings
  sections?: SectionInstance[]
  report: ThemeValidationReport
} {
  const checks: ValidationCheckResult[] = []

  const parsedSettings = ThemeSettingsSchema.safeParse(settingsInput)
  const parsedSections = ThemeSectionsSchema.safeParse(
    unwrapSections(sectionsInput)
  )

  checks.push({
    code: "SCHEMA_INTEGRITY",
    category: "brand",
    label: "Contrato de Schema e Sanitizacao",
    passed: parsedSettings.success && parsedSections.success,
    detail:
      parsedSettings.success && parsedSections.success
        ? "Todos os campos respeitam limites de tamanho e estao livres de codigo arbitrario."
        : "Campos fora do contrato permitido ou tentativa de markup inseguro.",
    severity: "blocking",
  })

  if (!parsedSettings.success || !parsedSections.success) {
    const errors: string[] = []
    if (!parsedSettings.success) {
      errors.push(
        ...parsedSettings.error.issues.map(
          (i) => `${i.path.join(".")}: ${i.message}`
        )
      )
    }
    if (!parsedSections.success) {
      errors.push(
        ...parsedSections.error.issues.map(
          (i) => `sections.${i.path.join(".")}: ${i.message}`
        )
      )
    }
    return {
      valid: false,
      report: {
        is_valid: false,
        score: 0,
        checks,
        errors,
      },
    }
  }

  const settings = parsedSettings.data
  const sections = parsedSections.data

  const enabledTypes = sections.filter((s) => s.enabled).map((s) => s.type)
  const heroIdx = enabledTypes.indexOf("hero_banner")
  const catalogIdx = enabledTypes.indexOf("featured_collections")
  const hasLockedOrder = heroIdx === 0 && catalogIdx === 1

  checks.push({
    code: "ANATOMY_LOCK",
    category: "anatomy",
    label: "Esqueleto Fixo Mindshop (Banner -> Header -> Hero -> Catalogo)",
    passed: hasLockedOrder,
    detail: hasLockedOrder
      ? "Hero e vitrine de colecoes estao na ordem canonica da identidade Mindshop."
      : "A primeira secao deve ser hero_banner seguida obrigatoriamente por featured_collections.",
    severity: "blocking",
  })

  const headerValid =
    settings.header.nav_links.length >= 3 && settings.header.nav_links.length <= 5
  checks.push({
    code: "HEADER_THREE_ZONES",
    category: "anatomy",
    label: "Contrato de Cabecalho em 3 Zonas (3-5 links)",
    passed: headerValid,
    detail: `${settings.header.nav_links.length} links ativos no menu principal (limite 3 a 5).`,
    severity: "blocking",
  })

  const signatureLocked = settings.footer.show_mindshop_signature === true
  checks.push({
    code: "MINDSHOP_SIGNATURE",
    category: "brand",
    label: "Assinatura Institucional Mindshop Obrigatoria",
    passed: signatureLocked,
    detail: signatureLocked
      ? "Selo discreto 'Powered by Mindshop' preservado no rodape."
      : "A assinatura Mindshop nao pode ser removida.",
    severity: "blocking",
  })

  const ctaContrast = computeContrastRatio(
    settings.tokens.accent_foreground,
    settings.tokens.accent_primary
  )
  const bodyContrast = computeContrastRatio(
    settings.tokens.fg_primary,
    settings.tokens.bg_canvas
  )
  const bannerContrast = computeContrastRatio(
    settings.tokens.announcement_fg,
    settings.tokens.announcement_bg
  )
  const contrastPassed =
    ctaContrast >= 4.5 && bodyContrast >= 4.5 && bannerContrast >= 4.5

  checks.push({
    code: "WCAG_AA_CONTRAST",
    category: "accessibility",
    label: "Contraste WCAG AA (>= 4.5:1)",
    passed: contrastPassed,
    detail: `CTA ${ctaContrast}:1 | Texto principal ${bodyContrast}:1 | Banner ${bannerContrast}:1.`,
    severity: "blocking",
  })

  const canvasSaturation = computeHslSaturation(settings.tokens.bg_canvas)
  const neutralCanvasPassed =
    canvasSaturation <= 12 ||
    settings.tokens.bg_canvas.toUpperCase() === "#F8FBFF" ||
    settings.tokens.bg_canvas.toUpperCase() === "#0F172A"
  checks.push({
    code: "NEUTRAL_CANVAS_60_30_10",
    category: "palette",
    label: "Regra 60-30-10 e Canvas Neutro",
    passed: neutralCanvasPassed,
    detail: `Saturacao do canvas base: ${canvasSaturation}% (garante destaque aos produtos).`,
    severity: "warning",
  })

  const fontPassed = ALLOWED_FONT_PAIRS.includes(settings.tokens.font_pair)
  checks.push({
    code: "TYPOGRAPHY_ALLOWLIST",
    category: "typography",
    label: "Par Tipografico Homologado Mindshop",
    passed: fontPassed,
    detail: `Par selecionado: ${settings.tokens.font_pair}.`,
    severity: "blocking",
  })

  const blockingFailures = checks.filter(
    (c) => c.severity === "blocking" && !c.passed
  )
  const passedCount = checks.filter((c) => c.passed).length
  const score = Math.round((passedCount / checks.length) * 100)

  return {
    valid: blockingFailures.length === 0,
    settings,
    sections,
    report: {
      is_valid: blockingFailures.length === 0,
      score,
      checks,
      errors: blockingFailures.map((c) => `${c.label}: ${c.detail}`),
    },
  }
}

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
    border_radius_px: 8,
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

export const DEFAULT_SECTIONS: SectionInstance[] = [
  {
    id: "sec_hero_main",
    type: "hero_banner",
    enabled: true,
    settings: { density: "spacious" },
  },
  {
    id: "sec_featured_collections",
    type: "featured_collections",
    enabled: true,
    settings: { max_collections: 3, columns: 3 },
  },
  {
    id: "sec_brand_story",
    type: "brand_story",
    enabled: true,
    settings: { alignment: "split" },
  },
]

export const OFFICIAL_THEME_PRESETS = [
  {
    theme_id: "obsidian-noir",
    version: "1.0.0",
    name: "Obsidian Noir",
    description:
      "Tema insignia em preto profundo e branco puro com contraste maximo e hero editorial em largura total.",
    engine_api_version: ENGINE_API_VERSION,
    release_status: "published" as const,
    manifest: {
      id: "obsidian-noir",
      name: "Obsidian Noir",
      version: "1.0.0",
      engineApiVersion: ENGINE_API_VERSION,
      supportedPageTypes: ["home", "collection", "category", "product", "search", "cart"],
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
    default_settings: OBSIDIAN_NOIR_DEFAULT_SETTINGS,
    default_sections: DEFAULT_SECTIONS,
  },
  {
    theme_id: "sky-blue",
    version: "1.0.0",
    name: "Sky Blue",
    description:
      "Primeiro tema oficial Mindshop: atmosfera luminosa azul ceu, canvas limpo e identidade estilo Shopify.",
    engine_api_version: ENGINE_API_VERSION,
    release_status: "published" as const,
    manifest: {
      id: "sky-blue",
      name: "Sky Blue",
      version: "1.0.0",
      engineApiVersion: ENGINE_API_VERSION,
      supportedPageTypes: ["home", "collection", "category", "product", "search", "cart"],
      capabilities: ["announcement-bar", "three-zone-header", "ribbon-hero", "wcag-aa-guardrails", "brand-story"],
      previewImage: "/images/hero_sky_blue_wave.jpg",
    },
    default_settings: SKY_BLUE_DEFAULT_SETTINGS,
    default_sections: DEFAULT_SECTIONS,
  },
  {
    theme_id: "slate-minimal",
    version: "1.0.0",
    name: "Slate Minimal",
    description:
      "Tema alternativo escuro com acento azul glacial mantendo 100% do esqueleto estrutural Mindshop.",
    engine_api_version: ENGINE_API_VERSION,
    release_status: "published" as const,
    manifest: {
      id: "slate-minimal",
      name: "Slate Minimal",
      version: "1.0.0",
      engineApiVersion: ENGINE_API_VERSION,
      supportedPageTypes: ["home", "collection", "category", "product", "search", "cart"],
      capabilities: ["announcement-bar", "three-zone-header", "wcag-aa-guardrails", "split-hero"],
      previewImage: "/images/hero_slate_minimal_campaign_1796807809547.jpg",
    },
    default_settings: SLATE_MINIMAL_DEFAULT_SETTINGS,
    default_sections: DEFAULT_SECTIONS,
  },
]
