import { Badge, Text } from "@medusajs/ui"
import { useState } from "react"
import { resolveBundledAdminAssetUrl } from "../lib/bundled-theme-assets"
import type { ThemeSettingsShape } from "../lib/design-tokens"
import type { AdminThemeSection } from "../lib/theme-editor-helpers"

export type CustomizerFocusSection =
  | "all"
  | "announcement"
  | "header"
  | "hero"
  | "catalog"
  | "editorial"
  | "footer"

export type CustomizerViewport = "desktop" | "mobile"

type ThemePreviewCanvasProps = {
  settings: ThemeSettingsShape
  sections?: AdminThemeSection[]
  focusSection: CustomizerFocusSection
  viewport: CustomizerViewport
  onSelectSection?: (section: Exclude<CustomizerFocusSection, "all">) => void
}

const FONT_FAMILY_MAP: Record<ThemeSettingsShape["tokens"]["font_pair"], string> = {
  "plus-jakarta-dm": "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif",
  "outfit-dm": "'Outfit', 'Inter', system-ui, sans-serif",
  "playfair-source": "'Playfair Display', Georgia, serif",
}

const SAMPLE_PRODUCTS = [
  {
    id: "preview-1",
    title: "Casaco Essencial Luanda",
    badge: "Mais Vendido",
    price: "28 500 Kz",
  },
  {
    id: "preview-2",
    title: "T-Shirt Algodão Premium",
    badge: "Novo",
    price: "12 900 Kz",
  },
  {
    id: "preview-3",
    title: "Saco Urbano Minimal",
    badge: "Stock Angola",
    price: "19 000 Kz",
  },
  {
    id: "preview-4",
    title: "Boné Linho Atlântico",
    badge: "Edição Limitada",
    price: "9 500 Kz",
  },
  {
    id: "preview-5",
    title: "Camisa Benguela Studio",
    badge: "Coleção",
    price: "24 000 Kz",
  },
  {
    id: "preview-6",
    title: "Cinto Pele Artesanal",
    badge: "Destaque",
    price: "15 500 Kz",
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

export const ThemePreviewCanvas = ({
  settings,
  sections = [],
  focusSection,
  viewport,
  onSelectSection,
}: ThemePreviewCanvasProps) => {
  const { tokens, brand, announcement, header, hero, editorial, footer } =
    settings
  const radius = `${Math.min(Math.max(tokens.border_radius_px, 0), 16)}px`
  const fontFamily =
    FONT_FAMILY_MAP[tokens.font_pair] || FONT_FAMILY_MAP["outfit-dm"]

  const heroSection = sections.find((s) => s.type === "hero_banner")
  const featuredSection = sections.find(
    (s) => s.type === "featured_collections"
  )
  const storySection = sections.find((s) => s.type === "brand_story")

  const heroCompact = heroSection?.settings?.density === "compact"
  const featuredColumns = Math.min(
    Math.max(Number(featuredSection?.settings?.columns ?? 3), 2),
    4
  )
  const maxCollections = Math.min(
    Math.max(Number(featuredSection?.settings?.max_collections ?? 3), 1),
    6
  )
  const storyEnabled = storySection ? storySection.enabled : true
  const storyCentered = storySection?.settings?.alignment === "centered"

  const annBgLum = hexLuminance(tokens.announcement_bg)
  const accentLum = hexLuminance(tokens.accent_primary)
  const announcementLowContrast =
    tokens.announcement_bg.toLowerCase() ===
      tokens.accent_primary.toLowerCase() ||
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

  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({})

  const isVisible = (section: Exclude<CustomizerFocusSection, "all">) =>
    focusSection === "all" || focusSection === section

  const resolveImageSrc = (url?: string | null) => {
    const resolved = resolveBundledAdminAssetUrl(url)
    if (!resolved || failedImages[resolved]) return null
    return resolved
  }

  const markImageFailed = (src: string) => {
    setFailedImages((prev) => (prev[src] ? prev : { ...prev, [src]: true }))
  }

  const heroImage = resolveImageSrc(hero.image_url)
  const logoImage = resolveImageSrc(brand.logo_url)
  const editorialImage = resolveImageSrc(editorial.image_url)

  const selectableFrame = (section: Exclude<CustomizerFocusSection, "all">) =>
    onSelectSection
      ? `cursor-pointer transition-all ${
          focusSection === section
            ? "ring-2 ring-ui-border-interactive ring-offset-2 ring-offset-ui-bg-subtle"
            : "hover:ring-1 hover:ring-ui-border-strong"
        }`
      : ""

  const desktopGridClass =
    featuredColumns === 2
      ? "grid-cols-2"
      : featuredColumns === 4
        ? "grid-cols-4"
        : "grid-cols-3"

  return (
    <div className="flex w-full justify-center">
      <div
        className={`flex w-full flex-col gap-3 transition-all duration-200 ${
          viewport === "mobile" ? "max-w-[390px]" : "max-w-[920px]"
        }`}
        style={{ fontFamily }}
      >
        {(isVisible("announcement") || isVisible("header")) && (
          <div
            className="overflow-hidden rounded-lg shadow-elevation-card-rest"
            style={{
              backgroundColor: tokens.bg_surface,
              border: `1px solid ${tokens.border_subtle}`,
            }}
          >
            {isVisible("announcement") &&
              (announcement.enabled ? (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelectSection?.("announcement")}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault()
                      onSelectSection?.("announcement")
                    }
                  }}
                  className={`flex flex-wrap items-center justify-center gap-2 px-4 py-2 text-xs font-medium ${selectableFrame(
                    "announcement"
                  )}`}
                  style={{
                    backgroundColor: tokens.announcement_bg,
                    color: tokens.announcement_fg,
                  }}
                >
                  {announcement.badge && (
                    <span
                      className="rounded px-2 py-0.5 text-[10px] font-semibold"
                      style={announcementBadgeStyle}
                    >
                      {announcement.badge}
                    </span>
                  )}
                  <span className="truncate">{announcement.text}</span>
                </div>
              ) : (
                focusSection === "announcement" && (
                  <div className="bg-ui-bg-base text-ui-fg-subtle flex items-center justify-between px-4 py-2.5 text-xs">
                    <span>Barra de anúncio oculta na montra.</span>
                    <Badge size="2xsmall" color="grey">
                      Desativada
                    </Badge>
                  </div>
                )
              ))}

            {isVisible("header") && (
              <div
                role="button"
                tabIndex={0}
                onClick={() => onSelectSection?.("header")}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault()
                    onSelectSection?.("header")
                  }
                }}
                className={`flex flex-col gap-2 px-5 py-3.5 ${selectableFrame(
                  "header"
                )}`}
                style={{
                  backgroundColor: tokens.bg_canvas,
                  color: tokens.fg_primary,
                }}
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2.5">
                    {logoImage ? (
                      <img
                        src={logoImage}
                        alt={brand.store_name}
                        onError={() => markImageFailed(logoImage)}
                        className="h-7 w-7 rounded-md object-cover"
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
                      {header.nav_links.slice(0, 5).map((item, idx) => (
                        <span
                          key={`${item.label}-${idx}`}
                          style={{ color: tokens.fg_muted }}
                        >
                          {item.label}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center gap-2 text-xs">
                    {header.show_search && (
                      <span
                        className="rounded px-2.5 py-1 text-[11px]"
                        style={{
                          backgroundColor: tokens.bg_subtle,
                          color: tokens.fg_muted,
                        }}
                      >
                        Pesquisar
                      </span>
                    )}
                    <span
                      className="rounded px-2.5 py-1 text-[11px] font-medium tabular-nums"
                      style={{
                        backgroundColor: tokens.accent_soft,
                        color: tokens.fg_primary,
                      }}
                    >
                      Cesto (2)
                    </span>
                  </div>
                </div>

                {viewport === "mobile" && header.nav_links.length > 0 && (
                  <div
                    className="flex flex-wrap gap-2 pt-2 text-[11px]"
                    style={{
                      borderTop: `1px solid ${tokens.border_subtle}`,
                      color: tokens.fg_muted,
                    }}
                  >
                    {header.nav_links.slice(0, 5).map((item, idx) => (
                      <span
                        key={`${item.label}-mob-${idx}`}
                        className="rounded px-2 py-0.5"
                        style={{ backgroundColor: tokens.bg_subtle }}
                      >
                        {item.label}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {isVisible("hero") && (
          <div
            role="button"
            tabIndex={0}
            onClick={() => onSelectSection?.("hero")}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault()
                onSelectSection?.("hero")
              }
            }}
            className={`overflow-hidden rounded-lg p-4 shadow-elevation-card-rest ${selectableFrame(
              "hero"
            )}`}
            style={{
              backgroundColor: tokens.bg_canvas,
              border: `1px solid ${tokens.border_subtle}`,
            }}
          >
            <div className="mb-2.5 flex items-center justify-between">
              <Text size="xsmall" className="text-ui-fg-subtle font-medium">
                Hero Principal ·{" "}
                {hero.layout_variant === "full_bleed"
                  ? "Full Bleed"
                  : hero.layout_variant === "ribbon_card"
                    ? "Ribbon Card"
                    : "Split Showcase"}
              </Text>
              <Text size="xsmall" className="text-ui-fg-muted tabular-nums">
                {heroCompact ? "Compacto" : "Espaçoso"} · Raio{" "}
                {tokens.border_radius_px}px
              </Text>
            </div>

            {hero.layout_variant === "split_showcase" ? (
              <div
                className={`grid gap-5 ${heroCompact ? "p-4" : "p-6"} ${
                  viewport === "mobile"
                    ? "grid-cols-1"
                    : "grid-cols-12 items-center"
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
                      className="text-[11px] font-semibold tracking-wider uppercase"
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
                    className="text-xl leading-tight font-semibold tracking-tight"
                    style={{ color: tokens.fg_primary }}
                  >
                    {hero.headline}
                  </h3>
                  <p
                    className="text-xs leading-relaxed"
                    style={{ color: tokens.fg_muted }}
                  >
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
                  {heroImage ? (
                    <img
                      src={heroImage}
                      alt={hero.headline}
                      onError={() => markImageFailed(heroImage)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div
                      className="flex h-full w-full items-center justify-center text-xs"
                      style={{ color: tokens.fg_muted }}
                    >
                      Imagem do Hero
                    </div>
                  )}
                </div>
              </div>
            ) : hero.layout_variant === "ribbon_card" ? (
              <div
                className={`relative flex flex-col items-center justify-center overflow-hidden text-center ${
                  heroCompact ? "min-h-[165px] p-5" : "min-h-[210px] p-8"
                }`}
                style={{
                  borderRadius: radius,
                  backgroundColor: tokens.accent_soft,
                  border: `1px solid ${tokens.border_subtle}`,
                }}
              >
                {heroImage && (
                  <img
                    src={heroImage}
                    alt={hero.headline}
                    onError={() => markImageFailed(heroImage)}
                    className="absolute inset-0 h-full w-full object-cover opacity-30"
                  />
                )}
                <div className="relative z-10 flex max-w-md flex-col items-center gap-2.5">
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <span
                      className="text-[11px] font-medium"
                      style={{ color: tokens.fg_muted }}
                    >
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
                    className="text-2xl leading-tight font-semibold tracking-tight"
                    style={{ color: tokens.accent_primary }}
                  >
                    {hero.headline}
                  </h3>
                  <p
                    className="text-xs leading-relaxed"
                    style={{ color: tokens.fg_primary }}
                  >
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
                className={`relative flex items-center overflow-hidden text-white ${
                  heroCompact ? "min-h-[175px] p-5" : "min-h-[225px] p-7"
                }`}
                style={{
                  borderRadius: radius,
                  backgroundColor: "#09090B",
                }}
              >
                {heroImage && (
                  <img
                    src={heroImage}
                    alt={hero.headline}
                    onError={() => markImageFailed(heroImage)}
                    className="absolute inset-0 h-full w-full object-cover opacity-55"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-r from-[#09090B]/95 via-[#09090B]/75 to-[#09090B]/30" />
                <div className="relative z-10 flex max-w-md flex-col items-start gap-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-medium tracking-widest text-zinc-300 uppercase">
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
                  <h3 className="text-2xl leading-tight font-semibold tracking-tight text-white">
                    {hero.headline}
                  </h3>
                  <p className="text-xs leading-relaxed text-zinc-200">
                    {hero.subheadline}
                  </p>
                  <span
                    className="mt-1 inline-flex items-center px-5 py-2 text-xs font-semibold"
                    style={{
                      backgroundColor: "#FFFFFF",
                      color: "#09090B",
                      borderRadius: "9999px",
                    }}
                  >
                    {hero.cta_label}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        {isVisible("catalog") && (
          <div
            role="button"
            tabIndex={0}
            onClick={() => onSelectSection?.("catalog")}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault()
                onSelectSection?.("catalog")
              }
            }}
            className={`rounded-lg p-4 shadow-elevation-card-rest ${selectableFrame(
              "catalog"
            )}`}
            style={{
              backgroundColor: tokens.bg_canvas,
              border: `1px solid ${tokens.border_subtle}`,
            }}
          >
            <div className="mb-3 flex items-center justify-between">
              <span
                className="text-xs font-semibold"
                style={{ color: tokens.fg_primary }}
              >
                Coleções em Destaque ({maxCollections} itens ·{" "}
                {featuredColumns} colunas)
              </span>
              <span className="text-[11px]" style={{ color: tokens.fg_muted }}>
                Moeda Kwanza (AOA)
              </span>
            </div>

            <div
              className={`grid gap-3 ${
                viewport === "mobile" ? "grid-cols-1" : desktopGridClass
              }`}
            >
              {SAMPLE_PRODUCTS.slice(0, maxCollections).map((item) => (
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
                    <span
                      className="text-[10px]"
                      style={{ color: tokens.fg_muted }}
                    >
                      Produto de demonstração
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

        {(isVisible("editorial") || isVisible("footer")) && (
          <div
            className="overflow-hidden rounded-lg shadow-elevation-card-rest"
            style={{
              backgroundColor: tokens.bg_surface,
              border: `1px solid ${tokens.border_subtle}`,
            }}
          >
            {isVisible("editorial") &&
              (storyEnabled ? (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelectSection?.("editorial")}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault()
                      onSelectSection?.("editorial")
                    }
                  }}
                  className={`p-5 ${selectableFrame("editorial")}`}
                >
                  <div
                    className={`grid gap-4 ${
                      viewport === "mobile" || storyCentered
                        ? "grid-cols-1 text-center"
                        : "grid-cols-12 items-center"
                    }`}
                  >
                    <div
                      className={
                        viewport === "mobile" || storyCentered
                          ? "flex flex-col items-center gap-2"
                          : "col-span-7 flex flex-col items-start gap-2"
                      }
                    >
                      <span
                        className="text-[11px] font-medium"
                        style={{ color: tokens.accent_primary }}
                      >
                        História Editorial
                      </span>
                      <h4
                        className="text-base font-semibold"
                        style={{ color: tokens.fg_primary }}
                      >
                        {editorial.title}
                      </h4>
                      <p
                        className="text-xs leading-relaxed"
                        style={{ color: tokens.fg_muted }}
                      >
                        {editorial.body}
                      </p>
                    </div>

                    <div
                      className={
                        viewport === "mobile" || storyCentered
                          ? "aspect-[16/9] w-full overflow-hidden"
                          : "col-span-5 aspect-[4/3] overflow-hidden"
                      }
                      style={{
                        backgroundColor: tokens.bg_subtle,
                        borderRadius: radius,
                      }}
                    >
                      {editorialImage ? (
                        <img
                          src={editorialImage}
                          alt={editorial.title}
                          onError={() => markImageFailed(editorialImage)}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div
                          className="flex h-full w-full items-center justify-center text-xs"
                          style={{ color: tokens.fg_muted }}
                        >
                          Imagem Editorial
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                focusSection === "editorial" && (
                  <div className="bg-ui-bg-base text-ui-fg-subtle flex items-center justify-between px-5 py-4 text-xs">
                    <span>
                      Secção &quot;História Editorial&quot; oculta na página
                      inicial.
                    </span>
                    <Badge size="2xsmall" color="grey">
                      Oculta
                    </Badge>
                  </div>
                )
              ))}

            {isVisible("footer") && (
              <div
                role="button"
                tabIndex={0}
                onClick={() => onSelectSection?.("footer")}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault()
                    onSelectSection?.("footer")
                  }
                }}
                className={`flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-[11px] ${selectableFrame(
                  "footer"
                )}`}
                style={{
                  borderTop: `1px solid ${tokens.border_subtle}`,
                  color: tokens.fg_muted,
                  backgroundColor: tokens.bg_canvas,
                }}
              >
                <span>© {footer.copyright_owner}</span>
                <span>Powered by Mindshop</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
