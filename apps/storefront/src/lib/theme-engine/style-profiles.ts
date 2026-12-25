/**
 * Style profiles give each official theme its own personality on top of the
 * editable tokens: typography rhythm, how large surfaces are framed, how the
 * header and product cards behave. Tokens (colours, radius, fonts) stay the
 * merchant's choice; the profile only decides the "voice" of the layout.
 */
export type ThemeStyleProfileId = "gallery" | "soft" | "architect"

type StyleProfile = {
  id: ThemeStyleProfileId
  /** Multiplier applied to the token radius for large surfaces (hero, panels). */
  surfaceRadiusScale: number
  surfaceRadiusMax: number
  vars: Record<string, string>
}

const PROFILES: Record<ThemeStyleProfileId, StyleProfile> = {
  // Obsidian Noir — gallery: flat, edge-to-edge, uppercase navigation.
  gallery: {
    id: "gallery",
    surfaceRadiusScale: 1,
    surfaceRadiusMax: 16,
    vars: {
      "--ms-heading-weight": "500",
      "--ms-heading-tracking": "-0.035em",
      "--ms-heading-leading": "1.02",
      "--ms-eyebrow-transform": "uppercase",
      "--ms-eyebrow-tracking": "0.16em",
      "--ms-nav-transform": "uppercase",
      "--ms-nav-tracking": "0.12em",
      "--ms-nav-size": "11.5px",
      "--ms-header-height": "64px",
      "--ms-header-border": "var(--ms-border-subtle)",
      "--ms-panel-bg": "transparent",
      "--ms-panel-pad": "0px",
      "--ms-media-bg": "var(--ms-bg-subtle)",
      "--ms-hero-inset": "0px",
      "--ms-hero-min-h": "clamp(420px, 62vh, 640px)",
      "--ms-footer-bg": "var(--ms-bg-canvas)",
      "--ms-footer-border": "var(--ms-border-subtle)",
    },
  },
  // Sky Blue — soft: rounded, airy, friendly.
  soft: {
    id: "soft",
    surfaceRadiusScale: 1.75,
    surfaceRadiusMax: 28,
    vars: {
      "--ms-heading-weight": "600",
      "--ms-heading-tracking": "-0.025em",
      "--ms-heading-leading": "1.08",
      "--ms-eyebrow-transform": "none",
      "--ms-eyebrow-tracking": "0em",
      "--ms-nav-transform": "none",
      "--ms-nav-tracking": "0em",
      "--ms-nav-size": "14px",
      "--ms-header-height": "68px",
      "--ms-header-border": "transparent",
      "--ms-panel-bg": "var(--ms-bg-subtle)",
      "--ms-panel-pad": "clamp(20px, 3.2vw, 40px)",
      "--ms-media-bg": "var(--ms-bg-subtle)",
      "--ms-hero-inset": "12px",
      "--ms-hero-min-h": "clamp(400px, 56vh, 540px)",
      "--ms-footer-bg": "var(--ms-bg-subtle)",
      "--ms-footer-border": "transparent",
    },
  },
  // Slate Minimal — architect: precise, serif display, thin rules.
  architect: {
    id: "architect",
    surfaceRadiusScale: 1,
    surfaceRadiusMax: 8,
    vars: {
      "--ms-heading-weight": "400",
      "--ms-heading-tracking": "-0.015em",
      "--ms-heading-leading": "1.06",
      "--ms-eyebrow-transform": "uppercase",
      "--ms-eyebrow-tracking": "0.22em",
      "--ms-nav-transform": "uppercase",
      "--ms-nav-tracking": "0.18em",
      "--ms-nav-size": "11px",
      "--ms-header-height": "72px",
      "--ms-header-border": "var(--ms-border-subtle)",
      "--ms-panel-bg": "transparent",
      "--ms-panel-pad": "0px",
      "--ms-media-bg": "var(--ms-bg-surface)",
      "--ms-hero-inset": "0px",
      "--ms-hero-min-h": "clamp(420px, 60vh, 600px)",
      "--ms-footer-bg": "var(--ms-bg-canvas)",
      "--ms-footer-border": "var(--ms-border-subtle)",
    },
  },
}

const THEME_TO_PROFILE: Record<string, ThemeStyleProfileId> = {
  "obsidian-noir": "gallery",
  "sky-blue": "soft",
  "slate-minimal": "architect",
}

export function resolveStyleProfile(themeId?: string | null): StyleProfile {
  const id = (themeId && THEME_TO_PROFILE[themeId]) || "soft"
  return PROFILES[id]
}

export function buildStyleProfileVars(
  themeId: string | null | undefined,
  radiusPx: number
): Record<string, string> {
  const profile = resolveStyleProfile(themeId)
  const r = Math.max(0, radiusPx)
  const surface = Math.min(
    Math.round(r * profile.surfaceRadiusScale),
    profile.surfaceRadiusMax
  )
  return {
    ...profile.vars,
    "--ms-radius-sm": `${Math.round(r / 2)}px`,
    "--ms-radius-lg": `${surface}px`,
  }
}
