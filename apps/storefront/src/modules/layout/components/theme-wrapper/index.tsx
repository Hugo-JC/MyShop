import {
  FONT_PAIR_CONFIG,
  ThemeSettings,
} from "@lib/theme-engine/contracts"
import {
  buildStyleProfileVars,
  resolveStyleProfile,
} from "@lib/theme-engine/style-profiles"
import React from "react"

type ThemeWrapperProps = {
  settings: ThemeSettings
  themeId: string
  themeVersion: string
  storeSlug: string
  children: React.ReactNode
}

function hexLuminance(hex: string): number {
  const clean = hex.replace("#", "").trim()
  if (clean.length !== 6) return 0.5
  const r = parseInt(clean.slice(0, 2), 16) / 255
  const g = parseInt(clean.slice(2, 4), 16) / 255
  const b = parseInt(clean.slice(4, 6), 16) / 255
  const linear = [r, g, b].map((c) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  )
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]
}

export default function ThemeWrapper({
  settings,
  themeId,
  themeVersion,
  storeSlug,
  children,
}: ThemeWrapperProps) {
  const fontConfig =
    FONT_PAIR_CONFIG[settings.tokens.font_pair] ??
    FONT_PAIR_CONFIG["plus-jakarta-dm"]

  const annBgLum = hexLuminance(settings.tokens.announcement_bg)
  const accentLum = hexLuminance(settings.tokens.accent_primary)
  const announcementLowContrast =
    settings.tokens.announcement_bg.toLowerCase() ===
      settings.tokens.accent_primary.toLowerCase() ||
    Math.abs(annBgLum - accentLum) < 0.09

  const announcementBadgeBg = announcementLowContrast
    ? annBgLum < 0.35
      ? "rgba(255, 255, 255, 0.16)"
      : "rgba(15, 23, 42, 0.08)"
    : settings.tokens.accent_primary
  const announcementBadgeFg = announcementLowContrast
    ? settings.tokens.announcement_fg
    : settings.tokens.accent_foreground
  const announcementBadgeBorder = announcementLowContrast
    ? annBgLum < 0.35
      ? "rgba(255, 255, 255, 0.24)"
      : "rgba(15, 23, 42, 0.16)"
    : "transparent"

  const darkHeroLowContrast = accentLum < 0.22
  const heroDarkBadgeBg = darkHeroLowContrast
    ? "rgba(255, 255, 255, 0.14)"
    : settings.tokens.accent_primary
  const heroDarkBadgeFg = darkHeroLowContrast
    ? "#FFFFFF"
    : settings.tokens.accent_foreground
  const heroDarkBadgeBorder = darkHeroLowContrast
    ? "rgba(255, 255, 255, 0.26)"
    : "rgba(255, 255, 255, 0.18)"

  const styleProfile = resolveStyleProfile(themeId)
  const cssVariables = {
    ...buildStyleProfileVars(themeId, settings.tokens.border_radius_px),
    "--ms-bg-canvas": settings.tokens.bg_canvas,
    "--ms-bg-surface": settings.tokens.bg_surface,
    "--ms-bg-subtle": settings.tokens.bg_subtle,
    "--ms-border-subtle": settings.tokens.border_subtle,
    "--ms-fg-primary": settings.tokens.fg_primary,
    "--ms-fg-muted": settings.tokens.fg_muted,
    "--ms-accent": settings.tokens.accent_primary,
    "--ms-accent-hover": settings.tokens.accent_hover,
    "--ms-accent-soft": settings.tokens.accent_soft,
    "--ms-accent-fg": settings.tokens.accent_foreground,
    "--ms-announcement-bg": settings.tokens.announcement_bg,
    "--ms-announcement-fg": settings.tokens.announcement_fg,
    "--ms-announcement-badge-bg": announcementBadgeBg,
    "--ms-announcement-badge-fg": announcementBadgeFg,
    "--ms-announcement-badge-border": announcementBadgeBorder,
    "--ms-hero-dark-badge-bg": heroDarkBadgeBg,
    "--ms-hero-dark-badge-fg": heroDarkBadgeFg,
    "--ms-hero-dark-badge-border": heroDarkBadgeBorder,
    "--ms-radius": `${settings.tokens.border_radius_px}px`,
    "--ms-button-radius":
      settings.tokens.button_shape === "rounded"
        ? `${settings.tokens.border_radius_px}px`
        : "9999px",
    "--ms-section-y":
      settings.tokens.section_spacing === "compact"
        ? "clamp(24px, 3.6cqw, 44px)"
        : settings.tokens.section_spacing === "spacious"
          ? "clamp(56px, 7.2cqw, 104px)"
          : "clamp(40px, 5.4cqw, 72px)",
    "--ms-content-max":
      settings.tokens.content_width === "normal" ? "1120px" : "1440px",
    "--ms-font-display": fontConfig.display,
    "--ms-font-body": fontConfig.body,
  } as React.CSSProperties

  return (
    <div
      style={cssVariables}
      data-mindshop-theme={`${themeId}@${themeVersion}`}
      data-mindshop-tenant={storeSlug}
      data-ms-style={styleProfile.id}
      className="min-h-screen flex flex-col bg-[var(--ms-bg-canvas)] text-[var(--ms-fg-primary)] transition-colors duration-200"
    >
      {children}
    </div>
  )
}
