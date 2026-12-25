/**
 * Palette refresh (Dec 2026): moves existing stores onto the new colour
 * palettes of the built-in themes **without touching customisations**.
 *
 * A token is only replaced when its current value is still exactly the old
 * built-in default. Any colour the merchant changed stays as it is.
 */

type TokenSwap = readonly [oldDefault: string, newDefault: string]

export const THEME_PALETTE_REFRESH: Record<string, Record<string, TokenSwap>> = {
  "obsidian-noir": {
    bg_subtle: ["#F4F4F5", "#F5F5F4"],
    border_subtle: ["#E4E4E7", "#E7E5E4"],
    fg_primary: ["#09090B", "#0A0A0A"],
    fg_muted: ["#52525B", "#57534E"],
    accent_primary: ["#09090B", "#0A0A0A"],
    accent_hover: ["#27272A", "#262626"],
    accent_soft: ["#F4F4F5", "#F5F5F4"],
    announcement_bg: ["#09090B", "#0A0A0A"],
    announcement_fg: ["#FFFFFF", "#FAFAF9"],
  },
  "sky-blue": {
    bg_subtle: ["#F8FAFC", "#F3F6FA"],
    border_subtle: ["#E2E8F0", "#E3E8EF"],
    fg_primary: ["#0F172A", "#0E1726"],
    fg_muted: ["#64748B", "#5B6576"],
    accent_primary: ["#2563EB", "#2F5FD0"],
    accent_hover: ["#1D4ED8", "#2550B5"],
    accent_soft: ["#EEF2FF", "#EAF0FB"],
    announcement_bg: ["#FFFFFF", "#EAF0FB"],
    announcement_fg: ["#0F172A", "#1E3A7A"],
  },
  "slate-minimal": {
    bg_canvas: ["#0F172A", "#141414"],
    bg_surface: ["#1E293B", "#1A1A1A"],
    bg_subtle: ["#1E293B", "#1F1F1F"],
    border_subtle: ["#334155", "#2B2B2B"],
    fg_primary: ["#F8FAFC", "#F3F1EC"],
    fg_muted: ["#CBD5E1", "#A8A49C"],
    accent_primary: ["#38BDF8", "#E9E4DA"],
    accent_hover: ["#0EA5E9", "#D8D2C6"],
    accent_soft: ["#0C4A6E", "#262420"],
    accent_foreground: ["#0F172A", "#141414"],
    announcement_bg: ["#1E293B", "#1F1F1F"],
    announcement_fg: ["#F8FAFC", "#F3F1EC"],
  },
}

const same = (a: unknown, b: string) =>
  typeof a === "string" && a.trim().toUpperCase() === b.toUpperCase()

export type PaletteRefreshResult = {
  settings: Record<string, unknown> | null
  changed: string[]
}

/** Returns new settings with old default colours swapped for the new ones. */
export function refreshThemePalette(
  themeId: string,
  settings: Record<string, unknown> | null | undefined
): PaletteRefreshResult {
  const swaps = THEME_PALETTE_REFRESH[themeId]
  if (!swaps || !settings || typeof settings !== "object") {
    return { settings: settings ?? null, changed: [] }
  }
  const tokens = settings.tokens as Record<string, unknown> | undefined
  if (!tokens || typeof tokens !== "object") {
    return { settings, changed: [] }
  }

  const changed: string[] = []
  const nextTokens: Record<string, unknown> = { ...tokens }
  for (const [key, [oldDefault, newDefault]] of Object.entries(swaps)) {
    if (same(tokens[key], oldDefault)) {
      nextTokens[key] = newDefault
      changed.push(key)
    }
  }

  if (changed.length === 0) return { settings, changed }
  return { settings: { ...settings, tokens: nextTokens }, changed }
}
