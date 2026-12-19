import { unwrapSectionsList } from "./design-tokens"

export type ThemeSectionType =
  | "hero_banner"
  | "featured_collections"
  | "brand_story"

export type AdminThemeSection = {
  id: string
  type: ThemeSectionType
  enabled: boolean
  settings: Record<string, unknown>
}

const DEFAULT_SECTION_LIST: AdminThemeSection[] = [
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

const LOCKED_SECTION_TYPES = new Set<ThemeSectionType>([
  "hero_banner",
  "featured_collections",
])

export function isSectionStructurallyLocked(type: ThemeSectionType): boolean {
  return LOCKED_SECTION_TYPES.has(type)
}

export function normalizeThemeSections(
  raw:
    | Record<string, unknown>[]
    | { items?: Record<string, unknown>[] }
    | null
    | undefined
): AdminThemeSection[] {
  const list = unwrapSectionsList(raw)
  const parsed: AdminThemeSection[] = []
  const seenTypes = new Set<ThemeSectionType>()

  for (const entry of list) {
    if (!entry || typeof entry !== "object") continue
    const type = entry.type as ThemeSectionType
    if (
      type !== "hero_banner" &&
      type !== "featured_collections" &&
      type !== "brand_story"
    ) {
      continue
    }
    if (seenTypes.has(type)) continue
    seenTypes.add(type)

    const fallback = DEFAULT_SECTION_LIST.find((d) => d.type === type)!
    const id =
      typeof entry.id === "string" && entry.id.trim().length > 0
        ? entry.id.trim()
        : fallback.id
    const locked = isSectionStructurallyLocked(type)
    const enabled = locked ? true : Boolean(entry.enabled)
    const rawSettings =
      entry.settings && typeof entry.settings === "object"
        ? (entry.settings as Record<string, unknown>)
        : {}

    parsed.push({
      id,
      type,
      enabled,
      settings: {
        ...fallback.settings,
        ...rawSettings,
      },
    })
  }

  for (const fallback of DEFAULT_SECTION_LIST) {
    if (!seenTypes.has(fallback.type)) {
      parsed.push({
        id: fallback.id,
        type: fallback.type,
        enabled: fallback.enabled,
        settings: { ...fallback.settings },
      })
    }
  }

  const hero = parsed.find((s) => s.type === "hero_banner")!
  const featured = parsed.find((s) => s.type === "featured_collections")!
  const rest = parsed.filter(
    (s) => s.type !== "hero_banner" && s.type !== "featured_collections"
  )

  return [hero, featured, ...rest]
}

export function toggleThemeSectionEnabled(
  sections: ReadonlyArray<AdminThemeSection>,
  sectionId: string,
  enabled: boolean
): AdminThemeSection[] {
  return sections.map((section) => {
    if (section.id !== sectionId) return section
    if (isSectionStructurallyLocked(section.type)) {
      return { ...section, enabled: true }
    }
    return { ...section, enabled }
  })
}

export function updateThemeSectionSettings(
  sections: ReadonlyArray<AdminThemeSection>,
  sectionId: string,
  patch: Record<string, unknown>
): AdminThemeSection[] {
  return sections.map((section) => {
    if (section.id !== sectionId) return section
    return {
      ...section,
      settings: {
        ...section.settings,
        ...patch,
      },
    }
  })
}

export function moveSecondarySection(
  sections: ReadonlyArray<AdminThemeSection>,
  sectionId: string,
  direction: "up" | "down"
): AdminThemeSection[] {
  const index = sections.findIndex((s) => s.id === sectionId)
  if (index < 2) return [...sections]

  const targetIndex = direction === "up" ? index - 1 : index + 1
  if (targetIndex < 2 || targetIndex >= sections.length) {
    return [...sections]
  }

  const copy = [...sections]
  const [moved] = copy.splice(index, 1)
  copy.splice(targetIndex, 0, moved)
  return copy
}

export function computeContrastRatioPreview(
  fgHex: string,
  bgHex: string
): number | null {
  const cleanFg = fgHex.replace("#", "").trim()
  const cleanBg = bgHex.replace("#", "").trim()
  if (!/^[0-9a-fA-F]{6}$/.test(cleanFg) || !/^[0-9a-fA-F]{6}$/.test(cleanBg)) {
    return null
  }

  const toLum = (hex: string) => {
    const num = parseInt(hex, 16)
    const channels = [(num >> 16) & 255, (num >> 8) & 255, num & 255].map(
      (value) => {
        const s = value / 255
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
      }
    )
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
  }

  const l1 = toLum(cleanFg)
  const l2 = toLum(cleanBg)
  const lighter = Math.max(l1, l2)
  const darker = Math.min(l1, l2)
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2))
}

export function isValidRelativeRouteInput(raw: string): boolean {
  const trimmed = raw.trim()
  return trimmed.startsWith("/") && !trimmed.startsWith("//")
}

export type HistoryState<T> = {
  past: T[]
  present: T
  future: T[]
}

const DEFAULT_MAX_HISTORY = 50

export function createHistoryState<T>(initial: T): HistoryState<T> {
  return {
    past: [],
    present: initial,
    future: [],
  }
}

export function pushHistoryState<T>(
  state: HistoryState<T>,
  next: T,
  maxEntries: number = DEFAULT_MAX_HISTORY
): HistoryState<T> {
  if (Object.is(state.present, next)) return state
  const nextPast = [...state.past, state.present]
  const trimmedPast =
    nextPast.length > maxEntries
      ? nextPast.slice(nextPast.length - maxEntries)
      : nextPast

  return {
    past: trimmedPast,
    present: next,
    future: [],
  }
}

export function undoHistoryState<T>(state: HistoryState<T>): HistoryState<T> {
  if (state.past.length === 0) return state
  const previous = state.past[state.past.length - 1]
  return {
    past: state.past.slice(0, -1),
    present: previous,
    future: [state.present, ...state.future],
  }
}

export function redoHistoryState<T>(state: HistoryState<T>): HistoryState<T> {
  if (state.future.length === 0) return state
  const [next, ...remainingFuture] = state.future
  return {
    past: [...state.past, state.present],
    present: next,
    future: remainingFuture,
  }
}

export function canUndoHistory<T>(state: HistoryState<T>): boolean {
  return state.past.length > 0
}

export function canRedoHistory<T>(state: HistoryState<T>): boolean {
  return state.future.length > 0
}

