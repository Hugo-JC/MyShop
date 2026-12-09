import {
  FONT_PAIR_CONFIG,
  ThemeSettings,
} from "@lib/theme-engine/contracts"
import React from "react"

type ThemeWrapperProps = {
  settings: ThemeSettings
  themeId: string
  themeVersion: string
  storeSlug: string
  children: React.ReactNode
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

  const cssVariables = {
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
    "--ms-radius": `${settings.tokens.border_radius_px}px`,
    "--ms-font-display": fontConfig.display,
    "--ms-font-body": fontConfig.body,
  } as React.CSSProperties

  return (
    <div
      style={cssVariables}
      data-mindshop-theme={`${themeId}@${themeVersion}`}
      data-mindshop-tenant={storeSlug}
      className="min-h-screen flex flex-col bg-[var(--ms-bg-canvas)] text-[var(--ms-fg-primary)] transition-colors duration-200"
    >
      {children}
    </div>
  )
}
