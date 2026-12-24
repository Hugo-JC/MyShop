import {
  ALLOWED_FONT_PAIRS,
  FONT_PAIR_CONFIG,
  type FontPairId,
  type HeroLayoutVariant,
  type ThemeSettings,
} from "@lib/theme-engine/contracts"
import { computeContrastRatio } from "@lib/theme-engine/validator"

export type ThemeTokens = ThemeSettings["tokens"]
export type TokenKey = keyof ThemeTokens
export type ColorTokenKey = Exclude<
  TokenKey,
  | "border_radius_px"
  | "font_pair"
  | "section_spacing"
  | "button_shape"
  | "content_width"
>

export type PalettePreset = {
  id: string
  name: string
  mood: string
  tokens: Omit<ThemeTokens, "border_radius_px" | "font_pair">
}

export const PALETTE_PRESETS: PalettePreset[] = [
  {
    id: "porcelana",
    name: "Porcelana",
    mood: "Claro e luminoso",
    tokens: {
      bg_canvas: "#FFFFFF",
      bg_surface: "#FFFFFF",
      bg_subtle: "#F5F7FB",
      border_subtle: "#E2E8F0",
      fg_primary: "#0F172A",
      fg_muted: "#64748B",
      accent_primary: "#2563EB",
      accent_hover: "#1D4ED8",
      accent_soft: "#EEF2FF",
      accent_foreground: "#FFFFFF",
      announcement_bg: "#FFFFFF",
      announcement_fg: "#0F172A",
    },
  },
  {
    id: "areia",
    name: "Areia",
    mood: "Orgânico e quente",
    tokens: {
      bg_canvas: "#FAF7F2",
      bg_surface: "#FFFFFF",
      bg_subtle: "#F3EDE4",
      border_subtle: "#E4DACB",
      fg_primary: "#241C15",
      fg_muted: "#6B5E51",
      accent_primary: "#9A4A2A",
      accent_hover: "#7E3A1E",
      accent_soft: "#F7E8DF",
      accent_foreground: "#FFFFFF",
      announcement_bg: "#241C15",
      announcement_fg: "#FAF7F2",
    },
  },
  {
    id: "floresta",
    name: "Floresta",
    mood: "Natural e calmo",
    tokens: {
      bg_canvas: "#F7F8F4",
      bg_surface: "#FFFFFF",
      bg_subtle: "#EEF2E9",
      border_subtle: "#DDE4D5",
      fg_primary: "#16221A",
      fg_muted: "#5A6A5C",
      accent_primary: "#1F6B45",
      accent_hover: "#155337",
      accent_soft: "#E2F0E7",
      accent_foreground: "#FFFFFF",
      announcement_bg: "#16221A",
      announcement_fg: "#F7F8F4",
    },
  },
  {
    id: "rose",
    name: "Rosé",
    mood: "Suave e editorial",
    tokens: {
      bg_canvas: "#FFF9F8",
      bg_surface: "#FFFFFF",
      bg_subtle: "#FBEFED",
      border_subtle: "#F1DEDA",
      fg_primary: "#2B1B1E",
      fg_muted: "#7B6166",
      accent_primary: "#B83A5A",
      accent_hover: "#962B47",
      accent_soft: "#FBE4EA",
      accent_foreground: "#FFFFFF",
      announcement_bg: "#2B1B1E",
      announcement_fg: "#FFF9F8",
    },
  },
  {
    id: "ardosia",
    name: "Ardósia",
    mood: "Noturno e técnico",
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
    },
  },
  {
    id: "obsidiana",
    name: "Obsidiana",
    mood: "Minimal e monocromático",
    tokens: {
      bg_canvas: "#09090B",
      bg_surface: "#131316",
      bg_subtle: "#1C1C20",
      border_subtle: "#2E2E34",
      fg_primary: "#FAFAFA",
      fg_muted: "#A1A1AA",
      accent_primary: "#F4F4F5",
      accent_hover: "#D4D4D8",
      accent_soft: "#27272A",
      accent_foreground: "#09090B",
      announcement_bg: "#F4F4F5",
      announcement_fg: "#09090B",
    },
  },
]

export const COLOR_TOKEN_META: Array<{
  key: ColorTokenKey
  label: string
  hint: string
}> = [
  { key: "bg_canvas", label: "Fundo da loja", hint: "Base de toda a montra" },
  { key: "bg_surface", label: "Superfícies", hint: "Cartões e cabeçalho" },
  { key: "fg_primary", label: "Texto principal", hint: "Títulos e conteúdos" },
  { key: "accent_primary", label: "Cor de destaque", hint: "Botões e chamadas" },
  { key: "accent_soft", label: "Destaque suave", hint: "Selos e fundos" },
  { key: "announcement_bg", label: "Barra de anúncio", hint: "Fundo da faixa superior" },
]

export const EDITORIAL_IMAGES = [
  {
    src: "/images/story_mindshop_craft_1796807809700.jpg",
    label: "Atelier",
  },
  {
    src: "/images/landing/03-vitrine-loja-moda.jpg",
    label: "Vitrine",
  },
  {
    src: "/images/landing/04-migracao-estoque-envios.jpg",
    label: "Operações",
  },
]

export const HERO_LAYOUT_OPTIONS: Array<{
  id: HeroLayoutVariant
  name: string
  description: string
}> = [
  {
    id: "full_bleed",
    name: "Imagem total",
    description: "Fotografia em largura total com texto sobreposto.",
  },
  {
    id: "ribbon_card",
    name: "Cartão em fita",
    description: "Imagem ampla com cartão de destaque sobreposto.",
  },
  {
    id: "split_showcase",
    name: "Editorial dividido",
    description: "Texto e imagem lado a lado, com muito respiro.",
  },
]

export const FONT_OPTIONS: Array<{
  id: FontPairId
  name: string
  body: string
  note: string
}> = ALLOWED_FONT_PAIRS.map((id) => {
  const [display, body] = FONT_PAIR_CONFIG[id].label.split(" + ")
  return {
    id,
    name: display,
    body,
    note:
      id === "plus-jakarta-dm"
        ? "Geométrica e contemporânea"
        : id === "outfit-dm"
          ? "Limpa, editorial e direta"
          : "Clássica, expressiva e premium",
  }
})

export const HERO_IMAGES = [
  {
    src: "/images/storefront/hero-urban.webp",
    label: "Editorial urbano",
  },
  {
    src: "/images/hero_myshop_abstract_cartoon.jpg",
    label: "Ilustração noir",
  },
  {
    src: "/images/hero_sky_blue_wave.jpg",
    label: "Onda luminosa",
  },
  {
    src: "/images/hero_sky_blue_campaign_1796807809786.jpg",
    label: "Campanha azul",
  },
  {
    src: "/images/hero_slate_minimal_campaign_1796807809547.jpg",
    label: "Noir minimal",
  },
]

export const PRODUCT_SAMPLES = [
  {
    id: "prod_tee",
    title: "T-Shirt Essencial",
    subtitle: "Algodão orgânico · 240 g",
    price: "12 900 Kz",
    compare_at_price: "16 500 Kz",
    badge: "Novo",
    rating: 4.9,
    reviews: 38,
    colors: ["#1B1C1E", "#E7E1D6", "#7A7E68"],
    image: "/images/storefront/product-tee.webp",
  },
  {
    id: "prod_sweat",
    title: "Sweatshirt Vintage",
    subtitle: "Interior escovado · Corte relaxado",
    price: "24 500 Kz",
    compare_at_price: "29 900 Kz",
    badge: "Mais vendido",
    rating: 4.8,
    reviews: 64,
    colors: ["#4B4E52", "#D8D2C6", "#2A2B2E"],
    image: "/images/storefront/product-sweatshirt.webp",
  },
  {
    id: "prod_pants",
    title: "Calças Urbanas",
    subtitle: "Prega simples · Cair fluido",
    price: "19 000 Kz",
    compare_at_price: null,
    badge: "",
    rating: 4.7,
    reviews: 21,
    colors: ["#4B4B51", "#9B9083", "#1F2023"],
    image: "/images/storefront/product-trousers.webp",
  },
  {
    id: "prod_mug",
    title: "Caneca MyShop",
    subtitle: "Cerâmica artesanal · 350 ml",
    price: "6 500 Kz",
    compare_at_price: "8 000 Kz",
    badge: "Edição limitada",
    rating: 5,
    reviews: 17,
    colors: ["#EDE8DE", "#2A2B2E"],
    image: "/images/storefront/product-mug.webp",
  },
]

export function normalizeHex(raw: string): string | null {
  const value = raw.trim().replace(/^#/, "")
  if (/^[0-9a-fA-F]{3}$/.test(value)) {
    return `#${value
      .split("")
      .map((char) => char + char)
      .join("")
      .toUpperCase()}`
  }
  if (/^[0-9a-fA-F]{6}$/.test(value)) {
    return `#${value.toUpperCase()}`
  }
  return null
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "")
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ]
}

function rgbToHex(rgb: [number, number, number]): string {
  return `#${rgb
    .map((channel) =>
      Math.round(Math.min(255, Math.max(0, channel)))
        .toString(16)
        .padStart(2, "0")
    )
    .join("")
    .toUpperCase()}`
}

export function mixHex(from: string, to: string, amount: number): string {
  const a = hexToRgb(from)
  const b = hexToRgb(to)
  const t = Math.min(1, Math.max(0, amount))
  return rgbToHex([
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ])
}

export function colorLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((channel) => {
    const value = channel / 255
    return value <= 0.03928
      ? value / 12.92
      : Math.pow((value + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function bestForeground(bg: string): string {
  return colorLuminance(bg) < 0.42 ? "#FFFFFF" : "#0B1020"
}

export function ensureContrast(
  foreground: string,
  background: string,
  minimum = 4.5
): string {
  const fg = normalizeHex(foreground) ?? bestForeground(background)
  const bg = normalizeHex(background) ?? "#FFFFFF"
  if (computeContrastRatio(fg, bg) >= minimum) return fg

  const target = colorLuminance(bg) < 0.42 ? "#FFFFFF" : "#050505"
  let candidate = fg
  for (let step = 1; step <= 20; step += 1) {
    candidate = mixHex(fg, target, step / 20)
    if (computeContrastRatio(candidate, bg) >= minimum) {
      return candidate
    }
  }
  return target
}

function accessibleAccent(
  raw: string,
  canvas: string
): { accent: string; foreground: string } {
  let accent = normalizeHex(raw) ?? "#2563EB"
  for (let step = 0; step <= 20; step += 1) {
    const foreground = bestForeground(accent)
    if (computeContrastRatio(foreground, accent) >= 4.5) {
      return { accent, foreground }
    }
    accent = mixHex(
      accent,
      colorLuminance(accent) < 0.42 ? "#FFFFFF" : "#050505",
      0.06
    )
  }
  const fallback = canvas === "#09090B" ? "#F4F4F5" : "#2563EB"
  return { accent: fallback, foreground: bestForeground(fallback) }
}

export function applyPalettePreset(
  tokens: ThemeTokens,
  preset: PalettePreset
): ThemeTokens {
  return {
    ...tokens,
    ...preset.tokens,
  }
}

export function harmonizeTokenChange(
  tokens: ThemeTokens,
  key: ColorTokenKey,
  rawValue: string
): ThemeTokens {
  const value = normalizeHex(rawValue)
  if (!value) return tokens

  const next: ThemeTokens = { ...tokens, [key]: value }

  if (key === "bg_canvas") {
    const dark = colorLuminance(value) < 0.42
    if (dark) {
      next.bg_surface = mixHex(value, "#FFFFFF", 0.06)
      next.bg_subtle = mixHex(value, "#FFFFFF", 0.1)
      next.border_subtle = mixHex(value, "#FFFFFF", 0.2)
      next.fg_primary = "#F8FAFC"
      next.fg_muted = "#CBD5E1"
      next.announcement_bg = next.bg_surface
      next.announcement_fg = "#F8FAFC"
    } else {
      next.bg_surface = "#FFFFFF"
      next.bg_subtle = mixHex(value, "#000000", 0.035)
      next.border_subtle = mixHex(value, "#000000", 0.13)
      next.fg_primary = "#111827"
      next.fg_muted = "#5B6472"
      next.announcement_bg = "#FFFFFF"
      next.announcement_fg = "#111827"
    }
    const accent = accessibleAccent(next.accent_primary, value)
    next.accent_primary = accent.accent
    next.accent_foreground = accent.foreground
    next.accent_soft = mixHex(accent.accent, value, 0.85)
    return next
  }

  if (key === "accent_primary") {
    const accent = accessibleAccent(value, next.bg_canvas)
    next.accent_primary = accent.accent
    next.accent_foreground = accent.foreground
    next.accent_hover = mixHex(
      accent.accent,
      colorLuminance(accent.accent) > 0.5 ? "#000000" : "#FFFFFF",
      0.16
    )
    next.accent_soft = mixHex(accent.accent, next.bg_canvas, 0.85)
    return next
  }

  if (key === "fg_primary") {
    next.fg_primary = ensureContrast(value, next.bg_canvas)
    return next
  }

  if (key === "announcement_bg") {
    next.announcement_fg = ensureContrast(next.announcement_fg, value)
    return next
  }

  if (key === "announcement_fg") {
    next.announcement_fg = ensureContrast(value, next.announcement_bg)
    return next
  }

  if (key === "accent_foreground") {
    next.accent_foreground = ensureContrast(value, next.accent_primary)
    return next
  }

  return next
}

export function detectPalettePreset(tokens: ThemeTokens): string | null {
  return (
    PALETTE_PRESETS.find(
      (preset) =>
        preset.tokens.bg_canvas.toUpperCase() === tokens.bg_canvas.toUpperCase() &&
        preset.tokens.accent_primary.toUpperCase() ===
          tokens.accent_primary.toUpperCase()
    )?.id ?? null
  )
}

export function buildThemeCssVars(tokens: ThemeTokens): Record<string, string> {
  const dark = colorLuminance(tokens.bg_canvas) < 0.42
  const announcementLowContrast =
    tokens.announcement_bg.toLowerCase() ===
      tokens.accent_primary.toLowerCase() ||
    Math.abs(
      colorLuminance(tokens.announcement_bg) -
        colorLuminance(tokens.accent_primary)
    ) < 0.09

  return {
    "--shop-bg": tokens.bg_canvas,
    "--shop-surface": tokens.bg_surface,
    "--shop-subtle": tokens.bg_subtle,
    "--shop-border": tokens.border_subtle,
    "--shop-fg": tokens.fg_primary,
    "--shop-muted": tokens.fg_muted,
    "--shop-accent": tokens.accent_primary,
    "--shop-accent-hover": tokens.accent_hover,
    "--shop-accent-soft": tokens.accent_soft,
    "--shop-accent-fg": tokens.accent_foreground,
    "--shop-announcement-bg": tokens.announcement_bg,
    "--shop-announcement-fg": tokens.announcement_fg,
    "--shop-announcement-badge-bg": announcementLowContrast
      ? dark
        ? "rgba(255,255,255,0.14)"
        : "rgba(15,23,42,0.08)"
      : tokens.accent_primary,
    "--shop-announcement-badge-fg": announcementLowContrast
      ? tokens.announcement_fg
      : tokens.accent_foreground,
    "--shop-radius": `${Math.min(Math.max(tokens.border_radius_px, 0), 16)}px`,
    "--shop-radius-lg": `${Math.min(Math.max(tokens.border_radius_px * 1.5, 0), 24)}px`,
    "--shop-section-y":
      tokens.section_spacing === "compact"
        ? "clamp(24px, 3.6cqw, 44px)"
        : tokens.section_spacing === "spacious"
          ? "clamp(56px, 7.2cqw, 104px)"
          : "clamp(40px, 5.4cqw, 72px)",
    "--shop-button-radius":
      tokens.button_shape === "rounded"
        ? `${Math.min(Math.max(tokens.border_radius_px, 0), 16)}px`
        : "9999px",
    "--shop-content-max": tokens.content_width === "normal" ? "1120px" : "1440px",
    "--ms-font-display":
      tokens.font_pair === "playfair-source"
        ? "var(--font-playfair), Georgia, serif"
        : tokens.font_pair === "outfit-dm"
          ? "var(--font-outfit), sans-serif"
          : "var(--font-plus-jakarta), sans-serif",
    "--ms-font-body":
      tokens.font_pair === "playfair-source"
        ? "var(--font-source-serif), Georgia, serif"
        : "var(--font-dm-sans), sans-serif",
    "--shop-font-display":
      tokens.font_pair === "playfair-source"
        ? "var(--font-playfair), Georgia, serif"
        : tokens.font_pair === "outfit-dm"
          ? "var(--font-outfit), sans-serif"
          : "var(--font-plus-jakarta), sans-serif",
    "--shop-font-body":
      tokens.font_pair === "playfair-source"
        ? "var(--font-source-serif), Georgia, serif"
        : "var(--font-dm-sans), sans-serif",
  }
}

export function fontPreviewStack(id: FontPairId): string {
  if (id === "playfair-source") return "var(--font-playfair), Georgia, serif"
  if (id === "outfit-dm") return "var(--font-outfit), sans-serif"
  return "var(--font-plus-jakarta), sans-serif"
}
