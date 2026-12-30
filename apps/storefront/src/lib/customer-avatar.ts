export type AvatarType = "google" | "preset" | "initials"

export type AvatarPresetId = 1 | 2 | 3 | 4 | 5

export type CustomerSessionInfo = {
  id: string
  first_name: string | null
  last_name: string | null
  email: string
  avatar_type: AvatarType | null
  avatar_preset_id: AvatarPresetId | null
  avatar_url: string | null
}

export type AvatarPresetMeta = {
  id: AvatarPresetId
  label: string
  bg: string
  accent: string
  skin: string
  hair: string
  shirt: string
}

export const AUTH_UPDATED_EVENT = "mystore:auth-updated"

export const AVATAR_PRESETS: readonly AvatarPresetMeta[] = [
  {
    id: 1,
    label: "Terracota",
    bg: "#F3E5DC",
    accent: "#B85D3B",
    skin: "#8D5524",
    hair: "#1F1917",
    shirt: "#2C2A29",
  },
  {
    id: 2,
    label: "Cobalto",
    bg: "#E0E8F5",
    accent: "#254E8A",
    skin: "#C68642",
    hair: "#2B1E16",
    shirt: "#254E8A",
  },
  {
    id: 3,
    label: "Sálvia",
    bg: "#E2ECE5",
    accent: "#2D5A43",
    skin: "#6F3F23",
    hair: "#18181B",
    shirt: "#2D5A43",
  },
  {
    id: 4,
    label: "Âmbar",
    bg: "#F6ECD5",
    accent: "#9C6B19",
    skin: "#E0AC69",
    hair: "#3B281E",
    shirt: "#4B3B2B",
  },
  {
    id: 5,
    label: "Ameixa",
    bg: "#ECE3EF",
    accent: "#5D3B6E",
    skin: "#A86C44",
    hair: "#1E1624",
    shirt: "#5D3B6E",
  },
] as const

const INITIALS_PALETTE = [
  { bg: "#1F2937", fg: "#FFFFFF" },
  { bg: "#254E8A", fg: "#FFFFFF" },
  { bg: "#2D5A43", fg: "#FFFFFF" },
  { bg: "#8F472B", fg: "#FFFFFF" },
  { bg: "#5D3B6E", fg: "#FFFFFF" },
  { bg: "#1E555C", fg: "#FFFFFF" },
] as const

export function sanitizeAvatarUrl(raw: unknown): string | null {
  if (typeof raw !== "string") {
    return null
  }
  const trimmed = raw.trim()
  if (!trimmed) {
    return null
  }
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== "https:") {
      return null
    }
    if (parsed.username || parsed.password) {
      return null
    }
    return parsed.toString()
  } catch {
    return null
  }
}

export function normalizeAvatarPresetId(raw: unknown): AvatarPresetId | null {
  const num = typeof raw === "string" ? Number(raw) : raw
  if (num === 1 || num === 2 || num === 3 || num === 4 || num === 5) {
    return num
  }
  return null
}

export function normalizeAvatarType(raw: unknown): AvatarType | null {
  if (raw === "google" || raw === "preset" || raw === "initials") {
    return raw
  }
  return null
}

export function extractCustomerAvatarMeta(
  metadata?: Record<string, unknown> | null
): {
  avatar_type: AvatarType | null
  avatar_preset_id: AvatarPresetId | null
  avatar_url: string | null
} {
  if (!metadata || typeof metadata !== "object") {
    return { avatar_type: null, avatar_preset_id: null, avatar_url: null }
  }

  const avatar_url =
    sanitizeAvatarUrl(metadata.avatar_url) ||
    sanitizeAvatarUrl(metadata.picture) ||
    sanitizeAvatarUrl(metadata.google_avatar_url)

  const avatar_preset_id = normalizeAvatarPresetId(metadata.avatar_preset_id)
  const avatar_type = normalizeAvatarType(metadata.avatar_type)

  return { avatar_type, avatar_preset_id, avatar_url }
}

export function getCustomerInitials(
  firstName?: string | null,
  lastName?: string | null,
  email?: string | null
): string {
  const first = (firstName || "").trim()
  const last = (lastName || "").trim()

  if (first && last) {
    return `${first[0]}${last[0]}`.toUpperCase()
  }
  if (first) {
    const parts = first.split(/\s+/).filter(Boolean)
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
    }
    return first.slice(0, 2).toUpperCase()
  }
  if (last) {
    return last.slice(0, 2).toUpperCase()
  }
  if (email) {
    const local = email.split("@")[0] || ""
    const clean = local.replace(/[^a-zA-Z0-9]/g, "")
    if (clean.length >= 2) {
      return clean.slice(0, 2).toUpperCase()
    }
    if (clean.length === 1) {
      return clean.toUpperCase()
    }
  }
  return "MS"
}

export function getCustomerDisplayName(
  firstName?: string | null,
  lastName?: string | null,
  email?: string | null
): string {
  const first = (firstName || "").trim().split(/\s+/)[0]
  if (first) {
    return first
  }
  const last = (lastName || "").trim().split(/\s+/)[0]
  if (last) {
    return last
  }
  if (email) {
    const local = email.split("@")[0]?.trim()
    if (local) {
      return local
    }
  }
  return "Conta"
}

export function getInitialsPalette(seed: string): { bg: string; fg: string } {
  let hash = 0
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0
  }
  return INITIALS_PALETTE[hash % INITIALS_PALETTE.length]
}

export type ResolvedAvatar =
  | { kind: "google"; url: string; initials: string; bg: string; fg: string }
  | { kind: "preset"; presetId: AvatarPresetId }
  | { kind: "initials"; initials: string; bg: string; fg: string }

export function resolveEffectiveAvatar(input: {
  first_name?: string | null
  last_name?: string | null
  email?: string | null
  avatar_type?: AvatarType | null
  avatar_preset_id?: AvatarPresetId | null
  avatar_url?: string | null
}): ResolvedAvatar {
  const initials = getCustomerInitials(
    input.first_name,
    input.last_name,
    input.email
  )
  const palette = getInitialsPalette(input.email || initials)
  const safeUrl = sanitizeAvatarUrl(input.avatar_url)

  if (input.avatar_type === "preset" && input.avatar_preset_id) {
    return { kind: "preset", presetId: input.avatar_preset_id }
  }

  if (input.avatar_type === "initials") {
    return { kind: "initials", initials, bg: palette.bg, fg: palette.fg }
  }

  if (safeUrl && (input.avatar_type === "google" || !input.avatar_type)) {
    return {
      kind: "google",
      url: safeUrl,
      initials,
      bg: palette.bg,
      fg: palette.fg,
    }
  }

  if (input.avatar_preset_id) {
    return { kind: "preset", presetId: input.avatar_preset_id }
  }

  return { kind: "initials", initials, bg: palette.bg, fg: palette.fg }
}

export function dispatchAuthUpdated(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(AUTH_UPDATED_EVENT))
  }
}
