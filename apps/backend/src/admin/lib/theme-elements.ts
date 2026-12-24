/**
 * Visual-editor element model for the admin theme editor.
 *
 * Mirrors apps/storefront/src/lib/theme-engine/elements.ts so what the
 * merchant styles here is exactly what the live storefront renders (the
 * storefront reads the same `settings.elements` map and section settings).
 */
import type { CSSProperties } from "react"
import type {
  ElementStyle,
  ElementStyleMap,
  ThemeSettingsShape,
} from "./design-tokens"
import type { AdminThemeSection } from "./theme-editor-helpers"

export type { ElementStyle, ElementStyleMap }

const ELEMENT_ALIGNMENTS = ["left", "center", "right"] as const
const ELEMENT_FONTS = ["display", "body"] as const
const ELEMENT_WEIGHTS = [400, 500, 600, 700, 800] as const
const SECTION_SPACING_OPTIONS = ["compact", "comfortable", "spacious"] as const
const BUTTON_SHAPE_OPTIONS = ["rounded", "pill"] as const
const CONTENT_WIDTH_OPTIONS = ["normal", "wide"] as const

export type EditableElementKey =
  | "announcement.text"
  | "announcement.badge"
  | "header.brand"
  | "hero.eyebrow"
  | "hero.headline"
  | "hero.subheadline"
  | "hero.cta"
  | "catalog.eyebrow"
  | "catalog.title"
  | "catalog.subtitle"
  | "catalog.cta"
  | "editorial.eyebrow"
  | "editorial.title"
  | "editorial.body"
  | "editorial.cta"
  | "footer.tagline"
  | "footer.copyright"

export type EditableElementKind =
  | "heading"
  | "paragraph"
  | "badge"
  | "button"
  | "brand"

export type EditableElementDef = {
  key: EditableElementKey
  label: string
  kind: EditableElementKind
  section: "announcement" | "header" | "hero" | "catalog" | "editorial" | "footer"
  maxLength: number
  defaultSize: number
}

export const EDITABLE_ELEMENTS: EditableElementDef[] = [
  { key: "announcement.text", label: "Mensagem da barra", kind: "paragraph", section: "announcement", maxLength: 80, defaultSize: 12 },
  { key: "announcement.badge", label: "Selo da barra", kind: "badge", section: "announcement", maxLength: 24, defaultSize: 10 },
  { key: "header.brand", label: "Nome da loja", kind: "brand", section: "header", maxLength: 32, defaultSize: 19 },
  { key: "hero.eyebrow", label: "Sobretítulo", kind: "paragraph", section: "hero", maxLength: 40, defaultSize: 12 },
  { key: "hero.headline", label: "Título principal", kind: "heading", section: "hero", maxLength: 72, defaultSize: 48 },
  { key: "hero.subheadline", label: "Descrição", kind: "paragraph", section: "hero", maxLength: 140, defaultSize: 16 },
  { key: "hero.cta", label: "Botão principal", kind: "button", section: "hero", maxLength: 24, defaultSize: 14 },
  { key: "catalog.eyebrow", label: "Sobretítulo da coleção", kind: "paragraph", section: "catalog", maxLength: 40, defaultSize: 12 },
  { key: "catalog.title", label: "Título da coleção", kind: "heading", section: "catalog", maxLength: 64, defaultSize: 28 },
  { key: "catalog.subtitle", label: "Descrição da coleção", kind: "paragraph", section: "catalog", maxLength: 140, defaultSize: 15 },
  { key: "catalog.cta", label: "Link ver tudo", kind: "button", section: "catalog", maxLength: 24, defaultSize: 13 },
  { key: "editorial.eyebrow", label: "Sobretítulo da história", kind: "paragraph", section: "editorial", maxLength: 40, defaultSize: 12 },
  { key: "editorial.title", label: "Título da história", kind: "heading", section: "editorial", maxLength: 64, defaultSize: 36 },
  { key: "editorial.body", label: "Texto da história", kind: "paragraph", section: "editorial", maxLength: 280, defaultSize: 16 },
  { key: "editorial.cta", label: "Botão da história", kind: "button", section: "editorial", maxLength: 32, defaultSize: 14 },
  { key: "footer.tagline", label: "Descrição do rodapé", kind: "paragraph", section: "footer", maxLength: 60, defaultSize: 13 },
  { key: "footer.copyright", label: "Direitos de autor", kind: "paragraph", section: "footer", maxLength: 48, defaultSize: 11 },
]

const ELEMENT_BY_KEY = new Map(EDITABLE_ELEMENTS.map((def) => [def.key, def]))

export function getEditableElement(key: string): EditableElementDef | null {
  return ELEMENT_BY_KEY.get(key as EditableElementKey) ?? null
}

export function isEditableElementKey(key: string): key is EditableElementKey {
  return ELEMENT_BY_KEY.has(key as EditableElementKey)
}

export const SECTION_CONTENT_DEFAULTS = {
  featured_collections: {
    eyebrow: "",
    title: "Produtos em destaque",
    subtitle: "",
    cta_label: "Ver tudo",
  },
  brand_story: {
    eyebrow: "",
    title: "",
    body: "",
    cta_label: "Explorar catálogo completo",
  },
} as const

export type CatalogSectionContent = {
  eyebrow: string
  title: string
  subtitle: string
  ctaLabel: string
  columns: 3 | 4
  maxProducts: number
}

export type EditorialSectionContent = {
  eyebrow: string
  ctaLabel: string
}

function readSection(
  sections: AdminThemeSection[] | undefined,
  type: AdminThemeSection["type"]
) {
  return sections?.find((section) => section.type === type) ?? null
}

function readSectionSetting(
  sections: AdminThemeSection[] | undefined,
  type: AdminThemeSection["type"],
  key: string,
  fallback: string
): string {
  const value = readSection(sections, type)?.settings?.[key]
  return typeof value === "string" && value.trim().length > 0 ? value : fallback
}

export function readCatalogContent(
  sections: AdminThemeSection[] | undefined
): CatalogSectionContent {
  const section = readSection(sections, "featured_collections")
  const columns = Number(section?.settings?.columns ?? 3) === 4 ? 4 : 3
  const rawMax = Number(section?.settings?.max_collections ?? 3)
  const maxProducts = Number.isFinite(rawMax)
    ? Math.min(8, Math.max(2, Math.round(rawMax)))
    : 3

  return {
    eyebrow: readSectionSetting(sections, "featured_collections", "eyebrow", SECTION_CONTENT_DEFAULTS.featured_collections.eyebrow),
    title: readSectionSetting(sections, "featured_collections", "title", SECTION_CONTENT_DEFAULTS.featured_collections.title),
    subtitle: readSectionSetting(sections, "featured_collections", "subtitle", SECTION_CONTENT_DEFAULTS.featured_collections.subtitle),
    ctaLabel: readSectionSetting(sections, "featured_collections", "cta_label", SECTION_CONTENT_DEFAULTS.featured_collections.cta_label),
    columns,
    maxProducts,
  }
}

export function readEditorialContent(
  sections: AdminThemeSection[] | undefined
): EditorialSectionContent {
  return {
    eyebrow: readSectionSetting(sections, "brand_story", "eyebrow", SECTION_CONTENT_DEFAULTS.brand_story.eyebrow),
    ctaLabel: readSectionSetting(sections, "brand_story", "cta_label", SECTION_CONTENT_DEFAULTS.brand_story.cta_label),
  }
}

export function patchSectionSetting(
  sections: AdminThemeSection[],
  type: AdminThemeSection["type"],
  key: string,
  value: string
): AdminThemeSection[] {
  return sections.map((section) =>
    section.type === type
      ? { ...section, settings: { ...section.settings, [key]: value } }
      : section
  )
}

export function readElementText(
  settings: ThemeSettingsShape,
  sections: AdminThemeSection[] | undefined,
  key: EditableElementKey
): string {
  switch (key) {
    case "announcement.text":
      return settings.announcement.text
    case "announcement.badge":
      return settings.announcement.badge ?? ""
    case "header.brand":
      return settings.brand.store_name
    case "hero.eyebrow":
      return settings.hero.eyebrow
    case "hero.headline":
      return settings.hero.headline
    case "hero.subheadline":
      return settings.hero.subheadline
    case "hero.cta":
      return settings.hero.cta_label
    case "catalog.eyebrow":
      return readSectionSetting(sections, "featured_collections", "eyebrow", SECTION_CONTENT_DEFAULTS.featured_collections.eyebrow)
    case "catalog.title":
      return readSectionSetting(sections, "featured_collections", "title", SECTION_CONTENT_DEFAULTS.featured_collections.title)
    case "catalog.subtitle":
      return readSectionSetting(sections, "featured_collections", "subtitle", SECTION_CONTENT_DEFAULTS.featured_collections.subtitle)
    case "catalog.cta":
      return readSectionSetting(sections, "featured_collections", "cta_label", SECTION_CONTENT_DEFAULTS.featured_collections.cta_label)
    case "editorial.eyebrow":
      return readSectionSetting(sections, "brand_story", "eyebrow", SECTION_CONTENT_DEFAULTS.brand_story.eyebrow)
    case "editorial.title":
      return settings.editorial.title
    case "editorial.body":
      return settings.editorial.body
    case "editorial.cta":
      return readSectionSetting(sections, "brand_story", "cta_label", SECTION_CONTENT_DEFAULTS.brand_story.cta_label)
    case "footer.tagline":
      return settings.brand.tagline ?? ""
    case "footer.copyright":
      return settings.footer.copyright_owner
  }
}

export function writeElementText(
  settings: ThemeSettingsShape,
  sections: AdminThemeSection[] | undefined,
  key: EditableElementKey,
  value: string
): { settings: ThemeSettingsShape; sections: AdminThemeSection[] } {
  const nextSections = sections ?? []
  const sectionPatch = (
    type: AdminThemeSection["type"],
    field: string
  ) => ({
    settings,
    sections: patchSectionSetting([...nextSections], type, field, value),
  })

  switch (key) {
    case "announcement.text":
      return {
        settings: { ...settings, announcement: { ...settings.announcement, text: value } },
        sections: nextSections,
      }
    case "announcement.badge":
      return {
        settings: { ...settings, announcement: { ...settings.announcement, badge: value } },
        sections: nextSections,
      }
    case "header.brand":
      return {
        settings: { ...settings, brand: { ...settings.brand, store_name: value } },
        sections: nextSections,
      }
    case "hero.eyebrow":
      return {
        settings: { ...settings, hero: { ...settings.hero, eyebrow: value } },
        sections: nextSections,
      }
    case "hero.headline":
      return {
        settings: { ...settings, hero: { ...settings.hero, headline: value } },
        sections: nextSections,
      }
    case "hero.subheadline":
      return {
        settings: { ...settings, hero: { ...settings.hero, subheadline: value } },
        sections: nextSections,
      }
    case "hero.cta":
      return {
        settings: { ...settings, hero: { ...settings.hero, cta_label: value } },
        sections: nextSections,
      }
    case "catalog.eyebrow":
      return sectionPatch("featured_collections", "eyebrow")
    case "catalog.title":
      return sectionPatch("featured_collections", "title")
    case "catalog.subtitle":
      return sectionPatch("featured_collections", "subtitle")
    case "catalog.cta":
      return sectionPatch("featured_collections", "cta_label")
    case "editorial.eyebrow":
      return sectionPatch("brand_story", "eyebrow")
    case "editorial.title":
      return {
        settings: { ...settings, editorial: { ...settings.editorial, title: value } },
        sections: nextSections,
      }
    case "editorial.body":
      return {
        settings: { ...settings, editorial: { ...settings.editorial, body: value } },
        sections: nextSections,
      }
    case "editorial.cta":
      return sectionPatch("brand_story", "cta_label")
    case "footer.tagline":
      return {
        settings: { ...settings, brand: { ...settings.brand, tagline: value } },
        sections: nextSections,
      }
    case "footer.copyright":
      return {
        settings: {
          ...settings,
          footer: { ...settings.footer, copyright_owner: value },
        },
        sections: nextSections,
      }
  }
}

const HEX_REGEX = /^#[0-9A-Fa-f]{6}$/

function clampNumber(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function normalizeElementStyle(raw: unknown): ElementStyle | null {
  if (!raw || typeof raw !== "object") return null
  const source = raw as Record<string, unknown>
  const style: ElementStyle = {}

  if (typeof source.color === "string" && HEX_REGEX.test(source.color)) {
    style.color = source.color.toUpperCase()
  }
  if (typeof source.font_size === "number" && Number.isFinite(source.font_size)) {
    style.font_size = Math.round(clampNumber(source.font_size, 8, 120))
  }
  if (
    typeof source.weight === "number" &&
    (ELEMENT_WEIGHTS as readonly number[]).includes(source.weight)
  ) {
    style.weight = source.weight as ElementStyle["weight"]
  }
  if (
    typeof source.align === "string" &&
    (ELEMENT_ALIGNMENTS as readonly string[]).includes(source.align)
  ) {
    style.align = source.align as ElementStyle["align"]
  }
  if (
    typeof source.font === "string" &&
    (ELEMENT_FONTS as readonly string[]).includes(source.font)
  ) {
    style.font = source.font as ElementStyle["font"]
  }
  if (typeof source.uppercase === "boolean") style.uppercase = source.uppercase
  if (typeof source.italic === "boolean") style.italic = source.italic

  return Object.keys(style).length > 0 ? style : null
}

export function normalizeElementStyles(raw: unknown): ElementStyleMap {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {}
  const result: ElementStyleMap = {}
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!isEditableElementKey(key)) continue
    const style = normalizeElementStyle(value)
    if (style) result[key] = style
    if (Object.keys(result).length >= 32) break
  }
  return result
}

export function getElementStyle(
  styles: ElementStyleMap | undefined,
  key: EditableElementKey
): ElementStyle | undefined {
  return styles?.[key]
}

function relativeLuminance(hex: string): number {
  const clean = hex.replace("#", "")
  if (clean.length !== 6) return 0.5
  const channels = [0, 2, 4].map((offset) => {
    const value = parseInt(clean.slice(offset, offset + 2), 16) / 255
    return value <= 0.03928
      ? value / 12.92
      : Math.pow((value + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
}

export function contrastForeground(backgroundHex: string): string {
  return relativeLuminance(backgroundHex) < 0.42 ? "#FFFFFF" : "#09090B"
}

/**
 * Inline styles for text-like elements. Mirrors what the real storefront
 * renders, so what is edited in the studio is what visitors see.
 */
export function elementTextStyle(
  styles: ElementStyleMap | undefined,
  key: EditableElementKey
): CSSProperties | undefined {
  const style = getElementStyle(styles, key)
  if (!style) return undefined
  const css: CSSProperties = {}
  if (style.color) css.color = style.color
  if (style.font_size) {
    css.fontSize = `${style.font_size}px`
    css.lineHeight = 1.15
  }
  if (style.weight) css.fontWeight = style.weight
  if (style.font) {
    css.fontFamily = style.font === "display" ? "var(--ms-font-display)" : "var(--ms-font-body)"
  }
  if (style.align) {
    css.textAlign = style.align
    if (key === "hero.headline" || key === "hero.subheadline" || key === "editorial.title" || key === "editorial.body") {
      css.display = "block"
      css.width = "100%"
    }
  }
  if (style.uppercase) {
    css.textTransform = "uppercase"
    css.letterSpacing = "0.08em"
  }
  if (style.italic) css.fontStyle = "italic"
  return css
}

export function elementAlignSelf(
  styles: ElementStyleMap | undefined,
  key: EditableElementKey
): CSSProperties["alignSelf"] | undefined {
  const align = getElementStyle(styles, key)?.align
  if (!align) return undefined
  if (align === "center") return "center"
  if (align === "right") return "flex-end"
  return "flex-start"
}

export function elementButtonStyle(
  styles: ElementStyleMap | undefined,
  key: EditableElementKey
): CSSProperties | undefined {
  const style = getElementStyle(styles, key)
  if (!style) return undefined
  const css: CSSProperties = {}
  if (style.color) {
    css.backgroundColor = style.color
    css.color = contrastForeground(style.color)
  }
  if (style.font_size) css.fontSize = `${style.font_size}px`
  if (style.weight) css.fontWeight = style.weight
  if (style.font) {
    css.fontFamily = style.font === "display" ? "var(--ms-font-display)" : "var(--ms-font-body)"
  }
  if (style.uppercase) {
    css.textTransform = "uppercase"
    css.letterSpacing = "0.06em"
  }
  if (style.italic) css.fontStyle = "italic"
  return css
}

export function setElementStyle(
  settings: ThemeSettingsShape,
  key: EditableElementKey,
  patch: Partial<ElementStyle>
): ThemeSettingsShape {
  const current = settings.elements?.[key] ?? {}
  const merged = normalizeElementStyle({ ...current, ...patch })
  const nextElements: ElementStyleMap = { ...(settings.elements ?? {}) }
  if (merged) nextElements[key] = merged
  else delete nextElements[key]
  return { ...settings, elements: nextElements }
}

export function clearElementStyle(
  settings: ThemeSettingsShape,
  key: EditableElementKey
): ThemeSettingsShape {
  if (!settings.elements || !settings.elements[key]) return settings
  const nextElements: ElementStyleMap = { ...settings.elements }
  delete nextElements[key]
  return { ...settings, elements: nextElements }
}

export function normalizeSectionSpacing(raw: unknown): ThemeSettingsShape["tokens"]["section_spacing"] {
  return (SECTION_SPACING_OPTIONS as readonly unknown[]).includes(raw)
    ? (raw as ThemeSettingsShape["tokens"]["section_spacing"])
    : undefined
}

export function normalizeButtonShape(raw: unknown): ThemeSettingsShape["tokens"]["button_shape"] {
  return (BUTTON_SHAPE_OPTIONS as readonly unknown[]).includes(raw)
    ? (raw as ThemeSettingsShape["tokens"]["button_shape"])
    : undefined
}

export function normalizeContentWidth(raw: unknown): ThemeSettingsShape["tokens"]["content_width"] {
  return (CONTENT_WIDTH_OPTIONS as readonly unknown[]).includes(raw)
    ? (raw as ThemeSettingsShape["tokens"]["content_width"])
    : undefined
}

export function sectionPaddingBlock(
  spacing: ThemeSettingsShape["tokens"]["section_spacing"] | undefined
): string {
  if (spacing === "compact") return "clamp(24px, 3.6cqw, 44px)"
  if (spacing === "spacious") return "clamp(56px, 7.2cqw, 104px)"
  return "clamp(40px, 5.4cqw, 72px)"
}

export function buttonRadius(
  shape: ThemeSettingsShape["tokens"]["button_shape"] | undefined,
  radiusPx: number
): string {
  return shape === "rounded" ? `${radiusPx}px` : "9999px"
}

export function contentMaxWidth(
  width: ThemeSettingsShape["tokens"]["content_width"] | undefined
): string {
  return width === "normal" ? "1120px" : "1440px"
}
