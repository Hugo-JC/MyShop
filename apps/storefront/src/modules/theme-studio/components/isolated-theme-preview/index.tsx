"use client"

import { ThemeSettings } from "@lib/theme-engine/contracts"

export type StudioFocusSection =
  | "all"
  | "announcement"
  | "header"
  | "hero"
  | "catalog"
  | "editorial"

export type StudioViewport = "desktop" | "mobile"

type IsolatedThemePreviewProps = {
  settings: ThemeSettings
  focusSection: StudioFocusSection
  viewport: StudioViewport
  onSelectSection?: (section: Exclude<StudioFocusSection, "all">) => void
}

const FONT_MAP: Record<ThemeSettings["tokens"]["font_pair"], string> = {
  "plus-jakarta-dm": "var(--font-plus-jakarta), sans-serif",
  "outfit-dm": "var(--font-outfit), sans-serif",
  "playfair-source": "var(--font-playfair), serif",
}

const PREVIEW_CATALOG_ITEMS = [
  {
    id: "st_1",
    title: "Casaco Essencial Luanda",
    badge: "Mais Vendido",
    price: "28 500 Kz",
  },
  {
    id: "st_2",
    title: "T-Shirt Algodão Premium",
    badge: "Novo",
    price: "12 900 Kz",
  },
  {
    id: "st_3",
    title: "Mochila Urbana Minimal",
    badge: "Entrega 24h",
    price: "19 000 Kz",
  },
]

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

export default function IsolatedThemePreview({
  settings,
  focusSection,
  viewport,
  onSelectSection,
}: IsolatedThemePreviewProps) {
  const { tokens, brand, announcement, header, hero, editorial, footer } =
    settings
  const radius = `${Math.min(Math.max(tokens.border_radius_px, 0), 16)}px`
  const fontFamily = FONT_MAP[tokens.font_pair] || FONT_MAP["outfit-dm"]

  const annBgLum = hexLuminance(tokens.announcement_bg)
  const accentLum = hexLuminance(tokens.accent_primary)
  const announcementLowContrast =
    tokens.announcement_bg.toLowerCase() === tokens.accent_primary.toLowerCase() ||
    Math.abs(annBgLum - accentLum) < 0.09
  const announcementBadgeStyle = {
    backgroundColor: announcementLowContrast
      ? annBgLum < 0.35
        ? "rgba(255, 255, 255, 0.16)"
        : "rgba(15, 23, 42, 0.08)"
      : tokens.accent_primary,
    color: announcementLowContrast
      ? tokens.announcement_fg
      : tokens.accent_foreground,
    border: announcementLowContrast
      ? annBgLum < 0.35
        ? "1px solid rgba(255, 255, 255, 0.24)"
        : "1px solid rgba(15, 23, 42, 0.16)"
      : "1px solid transparent",
  }
  const darkHeroLowContrast = accentLum < 0.22
  const heroDarkBadgeStyle = {
    backgroundColor: darkHeroLowContrast
      ? "rgba(255, 255, 255, 0.14)"
      : tokens.accent_primary,
    color: darkHeroLowContrast ? "#FFFFFF" : tokens.accent_foreground,
    border: darkHeroLowContrast
      ? "1px solid rgba(255, 255, 255, 0.26)"
      : "1px solid rgba(255, 255, 255, 0.18)",
    borderRadius: radius,
  }

  const show = (sec: Exclude<StudioFocusSection, "all">) =>
    focusSection === "all" || focusSection === sec

  const ringClass = (sec: Exclude<StudioFocusSection, "all">) =>
    onSelectSection
      ? `cursor-pointer transition-all ${
          focusSection === sec
            ? "ring-2 ring-[#2563EB] ring-offset-2 ring-offset-[#F2F1EE]"
            : "hover:ring-2 hover:ring-[#1F2937]/20"
        }`
      : ""

  return (
    <div className="flex w-full justify-center" data-testid="studio-isolated-preview">
      <div
        className={`flex w-full flex-col gap-4 transition-all duration-200 ${
          viewport === "mobile" ? "max-w-[390px]" : "max-w-[900px]"
        }`}
        style={{ fontFamily }}
      >
        {(show("announcement") || show("header")) && (
          <div
            className="overflow-hidden rounded-2xl shadow-[0_4px_24px_-10px_rgba(15,23,42,0.12)]"
            style={{
              backgroundColor: tokens.bg_surface,
              border: `1px solid ${tokens.border_subtle}`,
            }}
          >
            {show("announcement") && announcement.enabled && (
              <div
                onClick={() => onSelectSection?.("announcement")}
                className={`flex flex-wrap items-center justify-center gap-2 px-4 py-2 text-xs font-medium ${ringClass(
                  "announcement"
                )}`}
                style={{
                  backgroundColor: tokens.announcement_bg,
                  color: tokens.announcement_fg,
                }}
              >
                {announcement.badge && (
                  <span
                    className="rounded-md px-2 py-0.5 text-[10px] font-semibold"
                    style={announcementBadgeStyle}
                  >
                    {announcement.badge}
                  </span>
                )}
                <span className="truncate">{announcement.text}</span>
              </div>
            )}

            {show("header") && (
              <div
                onClick={() => onSelectSection?.("header")}
                className={`flex items-center justify-between gap-4 px-5 py-3.5 ${ringClass(
                  "header"
                )}`}
                style={{
                  backgroundColor: tokens.bg_canvas,
                  color: tokens.fg_primary,
                }}
              >
                <div className="flex items-center gap-2.5">
                  {brand.logo_url ? (
                    <img
                      src={brand.logo_url}
                      alt={brand.store_name}
                      className="h-7 w-7 rounded-lg object-cover"
                    />
                  ) : (
                    <div
                      className="flex h-7 w-7 items-center justify-center text-xs font-semibold"
                      style={{
                        borderRadius: radius,
                        backgroundColor: tokens.accent_primary,
                        color: tokens.accent_foreground,
                      }}
                    >
                      {brand.store_name.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <span className="text-sm font-semibold tracking-tight">
                    {brand.store_name}
                  </span>
                </div>

                {viewport === "desktop" && (
                  <div className="flex items-center gap-4 text-xs font-medium">
                    {header.nav_links.slice(0, 4).map((link, idx) => (
                      <span
                        key={`${link.label}-${idx}`}
                        style={{ color: tokens.fg_muted }}
                      >
                        {link.label}
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-2 text-xs">
                  {header.show_search && (
                    <span
                      className="rounded-lg px-2.5 py-1 text-[11px]"
                      style={{
                        backgroundColor: tokens.bg_subtle,
                        color: tokens.fg_muted,
                      }}
                    >
                      Pesquisar
                    </span>
                  )}
                  <span
                    className="rounded-lg px-2.5 py-1 text-[11px] font-medium tabular-nums"
                    style={{
                      backgroundColor: tokens.accent_soft,
                      color: tokens.fg_primary,
                    }}
                  >
                    Cesto (2)
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        {show("hero") && (
          <div
            onClick={() => onSelectSection?.("hero")}
            className={`overflow-hidden rounded-2xl p-4 shadow-[0_4px_24px_-10px_rgba(15,23,42,0.12)] ${ringClass(
              "hero"
            )}`}
            style={{
              backgroundColor: tokens.bg_canvas,
              border: `1px solid ${tokens.border_subtle}`,
            }}
          >
            <div className="mb-2.5 flex items-center justify-between text-[11px] text-[#6B7280]">
              <span>
                Prévia Hero &amp; Badges ·{" "}
                {hero.layout_variant === "full_bleed"
                  ? "Full Bleed"
                  : hero.layout_variant === "ribbon_card"
                    ? "Ribbon Card"
                    : "Split Showcase"}
              </span>
              <span className="tabular-nums">Raio {tokens.border_radius_px}px</span>
            </div>

            {hero.layout_variant === "split_showcase" ? (
              <div
                className={`grid gap-5 p-6 ${
                  viewport === "mobile" ? "grid-cols-1" : "grid-cols-12 items-center"
                }`}
                style={{
                  backgroundColor: tokens.bg_surface,
                  borderRadius: radius,
                  border: `1px solid ${tokens.border_subtle}`,
                }}
              >
                <div
                  className={
                    viewport === "mobile"
                      ? "flex flex-col items-start gap-2.5"
                      : "col-span-7 flex flex-col items-start gap-2.5"
                  }
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="text-[11px] font-semibold uppercase tracking-wider"
                      style={{ color: tokens.accent_primary }}
                    >
                      {hero.eyebrow}
                    </span>
                    {hero.badge && (
                      <span
                        className="px-2.5 py-0.5 text-[11px] font-medium"
                        style={{
                          backgroundColor: tokens.accent_soft,
                          color: tokens.fg_primary,
                          borderRadius: radius,
                        }}
                      >
                        {hero.badge}
                      </span>
                    )}
                  </div>
                  <h3
                    className="text-xl font-semibold leading-tight"
                    style={{ color: tokens.fg_primary }}
                  >
                    {hero.headline}
                  </h3>
                  <p className="text-xs" style={{ color: tokens.fg_muted }}>
                    {hero.subheadline}
                  </p>
                  <span
                    className="mt-1 inline-flex items-center px-4 py-2 text-xs font-semibold"
                    style={{
                      backgroundColor: tokens.accent_primary,
                      color: tokens.accent_foreground,
                      borderRadius: radius,
                    }}
                  >
                    {hero.cta_label}
                  </span>
                </div>

                <div
                  className={
                    viewport === "mobile"
                      ? "aspect-[16/10] overflow-hidden"
                      : "col-span-5 aspect-[4/3] overflow-hidden"
                  }
                  style={{
                    backgroundColor: tokens.bg_subtle,
                    borderRadius: radius,
                  }}
                >
                  {hero.image_url && (
                    <img
                      src={hero.image_url}
                      alt={hero.headline}
                      className="h-full w-full object-cover"
                    />
                  )}
                </div>
              </div>
            ) : hero.layout_variant === "ribbon_card" ? (
              <div
                className="relative flex min-h-[210px] flex-col items-center justify-center overflow-hidden p-8 text-center"
                style={{
                  borderRadius: radius,
                  backgroundColor: tokens.accent_soft,
                  border: `1px solid ${tokens.border_subtle}`,
                }}
              >
                {hero.image_url && (
                  <img
                    src={hero.image_url}
                    alt={hero.headline}
                    className="absolute inset-0 h-full w-full object-cover opacity-30"
                  />
                )}
                <div className="relative z-10 flex max-w-md flex-col items-center gap-2.5">
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <span className="text-[11px] font-medium" style={{ color: tokens.fg_muted }}>
                      {hero.eyebrow}
                    </span>
                    {hero.badge && (
                      <span
                        className="px-2.5 py-0.5 text-[11px] font-semibold"
                        style={{
                          backgroundColor: tokens.bg_surface,
                          color: tokens.accent_primary,
                          borderRadius: radius,
                        }}
                      >
                        {hero.badge}
                      </span>
                    )}
                  </div>
                  <h3
                    className="text-2xl font-semibold leading-tight"
                    style={{ color: tokens.accent_primary }}
                  >
                    {hero.headline}
                  </h3>
                  <p className="text-xs" style={{ color: tokens.fg_primary }}>
                    {hero.subheadline}
                  </p>
                  <span
                    className="mt-1 inline-flex items-center px-5 py-2 text-xs font-semibold"
                    style={{
                      backgroundColor: tokens.accent_primary,
                      color: tokens.accent_foreground,
                      borderRadius: "9999px",
                    }}
                  >
                    {hero.cta_label}
                  </span>
                </div>
              </div>
            ) : (
              <div
                className="relative flex min-h-[220px] items-center overflow-hidden p-7 text-white"
                style={{
                  borderRadius: radius,
                  backgroundColor: "#09090B",
                }}
              >
                {hero.image_url && (
                  <img
                    src={hero.image_url}
                    alt={hero.headline}
                    className="absolute inset-0 h-full w-full object-cover opacity-55"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-r from-[#09090B]/95 via-[#09090B]/75 to-[#09090B]/30" />
                <div className="relative z-10 flex max-w-md flex-col items-start gap-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-medium uppercase tracking-widest text-zinc-300">
                      {hero.eyebrow}
                    </span>
                    {hero.badge && (
                      <span
                        className="px-2.5 py-0.5 text-[11px] font-medium"
                        style={heroDarkBadgeStyle}
                      >
                        {hero.badge}
                      </span>
                    )}
                  </div>
                  <h3 className="text-2xl font-semibold leading-tight text-white">
                    {hero.headline}
                  </h3>
                  <p className="text-xs leading-relaxed text-zinc-200">
                    {hero.subheadline}
                  </p>
                  <span className="mt-1 inline-flex items-center rounded-full bg-white px-5 py-2 text-xs font-semibold text-[#09090B]">
                    {hero.cta_label}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        {show("catalog") && (
          <div
            onClick={() => onSelectSection?.("catalog")}
            className={`rounded-2xl p-4 shadow-[0_4px_24px_-10px_rgba(15,23,42,0.12)] ${ringClass(
              "catalog"
            )}`}
            style={{
              backgroundColor: tokens.bg_canvas,
              border: `1px solid ${tokens.border_subtle}`,
            }}
          >
            <div className="mb-3 flex items-center justify-between text-xs">
              <span className="font-semibold" style={{ color: tokens.fg_primary }}>
                Prévia de Cartões de Produto
              </span>
              <span style={{ color: tokens.fg_muted }}>Preços em Kwanza (AOA)</span>
            </div>
            <div
              className={`grid gap-3 ${
                viewport === "mobile" ? "grid-cols-1" : "grid-cols-3"
              }`}
            >
              {PREVIEW_CATALOG_ITEMS.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-2.5 p-3"
                  style={{
                    backgroundColor: tokens.bg_surface,
                    borderRadius: radius,
                    border: `1px solid ${tokens.border_subtle}`,
                  }}
                >
                  <div
                    className="flex aspect-[4/3] flex-col justify-between p-2.5"
                    style={{
                      backgroundColor: tokens.bg_subtle,
                      borderRadius: radius,
                    }}
                  >
                    <span
                      className="self-start px-2 py-0.5 text-[10px] font-medium"
                      style={{
                        backgroundColor: tokens.accent_soft,
                        color: tokens.fg_primary,
                        borderRadius: radius,
                      }}
                    >
                      {item.badge}
                    </span>
                    <span className="text-[10px]" style={{ color: tokens.fg_muted }}>
                      Artigo da montra
                    </span>
                  </div>
                  <div>
                    <div
                      className="truncate text-xs font-medium"
                      style={{ color: tokens.fg_primary }}
                    >
                      {item.title}
                    </div>
                    <div className="mt-1 flex items-center justify-between">
                      <span
                        className="text-xs font-semibold tabular-nums"
                        style={{ color: tokens.fg_primary }}
                      >
                        {item.price}
                      </span>
                      <span
                        className="px-2.5 py-1 text-[10px] font-semibold"
                        style={{
                          backgroundColor: tokens.accent_primary,
                          color: tokens.accent_foreground,
                          borderRadius: radius,
                        }}
                      >
                        Adicionar
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {show("editorial") && (
          <div
            onClick={() => onSelectSection?.("editorial")}
            className={`rounded-2xl p-4 shadow-[0_4px_24px_-10px_rgba(15,23,42,0.12)] ${ringClass(
              "editorial"
            )}`}
            style={{
              backgroundColor: tokens.bg_surface,
              border: `1px solid ${tokens.border_subtle}`,
            }}
          >
            <div className="flex flex-col gap-2">
              <span className="text-[11px] font-medium" style={{ color: tokens.accent_primary }}>
                História Editorial &amp; Rodapé
              </span>
              <h4 className="text-sm font-semibold" style={{ color: tokens.fg_primary }}>
                {editorial.title}
              </h4>
              <p className="text-xs leading-relaxed" style={{ color: tokens.fg_muted }}>
                {editorial.body}
              </p>
              <div
                className="mt-2 flex flex-wrap items-center justify-between gap-2 pt-2.5 text-[11px]"
                style={{
                  borderTop: `1px solid ${tokens.border_subtle}`,
                  color: tokens.fg_muted,
                }}
              >
                <span>© {footer.copyright_owner}</span>
                <span>Powered by Mindshop</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
