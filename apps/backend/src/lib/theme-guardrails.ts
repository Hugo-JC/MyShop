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
      "Tema galeria em preto e branco puro, cantos retos e hero de ponta a ponta.",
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
      "Tema leve em branco e azul suave, arredondado e pensado para o telemóvel.",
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
      "Tema escuro em grafite e creme, com títulos em serifa e cantos precisos.",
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
