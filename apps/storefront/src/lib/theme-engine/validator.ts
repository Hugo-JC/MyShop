import {
  ALLOWED_FONT_PAIRS,
  ALLOWED_SECTION_TYPES,
  SectionInstance,
  ThemeSettings,
  ThemeValidationReport,
  ValidationCheckResult,
} from "./contracts"

const HEX_REGEX = /^#[0-9A-Fa-f]{6}$/
const UNSAFE_REGEX = /[<>]|javascript:|expression\(|@import/i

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
  if (!HEX_REGEX.test(fgHex) || !HEX_REGEX.test(bgHex)) return 0
  const l1 = relativeLuminance(fgHex)
  const l2 = relativeLuminance(bgHex)
  const lighter = Math.max(l1, l2)
  const darker = Math.min(l1, l2)
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2))
}

export function computeHslSaturation(hex: string): number {
  if (!HEX_REGEX.test(hex)) return 100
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

function elementsSchemaValid(raw: unknown): boolean {
  if (raw === undefined) return true
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return false
  const entries = Object.entries(raw as Record<string, unknown>)
  if (entries.length > 32) return false
  return entries.every(([key, value]) => {
    if (!/^[a-z0-9_.]+$/.test(key)) return false
    if (!value || typeof value !== "object" || Array.isArray(value)) return false
    const style = value as Record<string, unknown>
    if (style.color !== undefined && !HEX_REGEX.test(String(style.color))) return false
    if (
      style.font_size !== undefined &&
      (typeof style.font_size !== "number" ||
        !Number.isFinite(style.font_size) ||
        style.font_size < 8 ||
        style.font_size > 120)
    ) {
      return false
    }
    if (
      style.weight !== undefined &&
      ![400, 500, 600, 700, 800].includes(Number(style.weight))
    ) {
      return false
    }
    if (
      style.align !== undefined &&
      !["left", "center", "right"].includes(String(style.align))
    ) {
      return false
    }
    if (
      style.font !== undefined &&
      !["display", "body"].includes(String(style.font))
    ) {
      return false
    }
    if (style.uppercase !== undefined && typeof style.uppercase !== "boolean") return false
    if (style.italic !== undefined && typeof style.italic !== "boolean") return false
    return true
  })
}

function isSafeText(value: unknown, minLen: number, maxLen: number): boolean {
  if (typeof value !== "string") return false
  const trimmed = value.trim()
  return (
    trimmed.length >= minLen &&
    trimmed.length <= maxLen &&
    !UNSAFE_REGEX.test(trimmed)
  )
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
  const errors: string[] = []

  const s = settingsInput as Partial<ThemeSettings> | null | undefined
  const rawSections = Array.isArray(sectionsInput)
    ? (sectionsInput as SectionInstance[])
    : []

  const schemaValid = Boolean(
    s &&
      s.brand &&
      isSafeText(s.brand.store_name, 1, 32) &&
      s.tokens &&
      HEX_REGEX.test(s.tokens.bg_canvas) &&
      HEX_REGEX.test(s.tokens.bg_surface) &&
      HEX_REGEX.test(s.tokens.bg_subtle) &&
      HEX_REGEX.test(s.tokens.border_subtle) &&
      HEX_REGEX.test(s.tokens.fg_primary) &&
      HEX_REGEX.test(s.tokens.fg_muted) &&
      HEX_REGEX.test(s.tokens.accent_primary) &&
      HEX_REGEX.test(s.tokens.accent_foreground) &&
      HEX_REGEX.test(s.tokens.announcement_bg) &&
      HEX_REGEX.test(s.tokens.announcement_fg) &&
      typeof s.tokens.border_radius_px === "number" &&
      s.tokens.border_radius_px >= 0 &&
      s.tokens.border_radius_px <= 16 &&
      s.announcement &&
      isSafeText(s.announcement.text, 1, 80) &&
      (s.announcement.badge === undefined ||
        s.announcement.badge === "" ||
        isSafeText(s.announcement.badge, 1, 24)) &&
      s.header &&
      Array.isArray(s.header.nav_links) &&
      s.header.nav_links.every(
        (item) =>
          isSafeText(item.label, 1, 20) &&
          typeof item.href === "string" &&
          item.href.startsWith("/")
      ) &&
      s.hero &&
      isSafeText(s.hero.eyebrow, 1, 40) &&
      (s.hero.badge === undefined ||
        s.hero.badge === "" ||
        isSafeText(s.hero.badge, 1, 32)) &&
      isSafeText(s.hero.headline, 1, 72) &&
      isSafeText(s.hero.subheadline, 1, 140) &&
      isSafeText(s.hero.cta_label, 1, 24) &&
      ["ribbon_card", "full_bleed", "split_showcase"].includes(
        s.hero.layout_variant
      ) &&
      s.editorial &&
      isSafeText(s.editorial.title, 1, 64) &&
      isSafeText(s.editorial.body, 1, 280) &&
      s.footer &&
      isSafeText(s.footer.copyright_owner, 1, 48) &&
      rawSections.length >= 2 &&
      rawSections.length <= 4 &&
      rawSections.every((sec) => ALLOWED_SECTION_TYPES.includes(sec.type)) &&
      elementsSchemaValid(s.elements)
  )

  checks.push({
    code: "SCHEMA_INTEGRITY",
    category: "brand",
    label: "Contrato de Schema e Sanitizacao",
    passed: schemaValid,
    detail: schemaValid
      ? "Todos os campos respeitam limites de tamanho e estao livres de codigo arbitrario."
      : "Campos fora do contrato permitido ou tentativa de markup inseguro.",
    severity: "blocking",
  })

  if (!schemaValid || !s || !s.tokens || !s.header || !s.footer) {
    errors.push("Campos de configuracao invalidos ou fora dos limites Mindshop.")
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

  const enabledTypes = rawSections
    .filter((sec) => sec.enabled)
    .map((sec) => sec.type)
  const hasLockedOrder =
    enabledTypes.indexOf("hero_banner") === 0 &&
    enabledTypes.indexOf("featured_collections") === 1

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
    s.header.nav_links.length >= 3 && s.header.nav_links.length <= 5
  checks.push({
    code: "HEADER_THREE_ZONES",
    category: "anatomy",
    label: "Contrato de Cabecalho em 3 Zonas (3-5 links)",
    passed: headerValid,
    detail: `${s.header.nav_links.length} links ativos no menu principal (limite 3 a 5).`,
    severity: "blocking",
  })

  const signatureLocked = s.footer.show_mindshop_signature === true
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
    s.tokens.accent_foreground,
    s.tokens.accent_primary
  )
  const bodyContrast = computeContrastRatio(
    s.tokens.fg_primary,
    s.tokens.bg_canvas
  )
  const bannerContrast = computeContrastRatio(
    s.tokens.announcement_fg,
    s.tokens.announcement_bg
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

  const canvasSaturation = computeHslSaturation(s.tokens.bg_canvas)
  const neutralCanvasPassed =
    canvasSaturation <= 12 ||
    s.tokens.bg_canvas.toUpperCase() === "#F8FBFF" ||
    s.tokens.bg_canvas.toUpperCase() === "#0F172A"
  checks.push({
    code: "NEUTRAL_CANVAS_60_30_10",
    category: "palette",
    label: "Regra 60-30-10 e Canvas Neutro",
    passed: neutralCanvasPassed,
    detail: `Saturacao do canvas base: ${canvasSaturation}% (garante destaque aos produtos).`,
    severity: "warning",
  })

  const fontPassed = ALLOWED_FONT_PAIRS.includes(s.tokens.font_pair)
  checks.push({
    code: "TYPOGRAPHY_ALLOWLIST",
    category: "typography",
    label: "Par Tipografico Homologado Mindshop",
    passed: fontPassed,
    detail: `Par selecionado: ${s.tokens.font_pair}.`,
    severity: "blocking",
  })

  const blockingFailures = checks.filter(
    (c) => c.severity === "blocking" && !c.passed
  )
  const passedCount = checks.filter((c) => c.passed).length
  const score = Math.round((passedCount / checks.length) * 100)

  return {
    valid: blockingFailures.length === 0,
    settings: s as ThemeSettings,
    sections: rawSections,
    report: {
      is_valid: blockingFailures.length === 0,
      score,
      checks,
      errors: blockingFailures.map((c) => `${c.label}: ${c.detail}`),
    },
  }
}
