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

export type CustomizerViewport = "desktop" | "tablet" | "mobile"

type ThemePreviewCanvasProps = {
  settings: ThemeSettingsShape
  sections?: AdminThemeSection[]
  focusSection: CustomizerFocusSection
  viewport: CustomizerViewport
  inspectorEnabled?: boolean
  onSelectSection?: (section: Exclude<CustomizerFocusSection, "all">) => void
}

const FONT_FAMILY_MAP: Record<ThemeSettingsShape["tokens"]["font_pair"], string> = {
  "plus-jakarta-dm": "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif",
  "outfit-dm": "'Outfit', 'Inter', system-ui, sans-serif",
  "playfair-source": "'Playfair Display', Georgia, serif",
}

const SECTION_LABELS: Record<Exclude<CustomizerFocusSection, "all">, string> = {
  announcement: "Barra de anúncio",
  header: "Cabeçalho",
  hero: "Hero principal",
  catalog: "Coleções em destaque",
  editorial: "História editorial",
  footer: "Rodapé",
}

const SAMPLE_PRODUCTS = [
  {
    id: "preview-1",
    title: "Casaco Essencial Luanda",
    badge: "Exemplo",
    price: "28 500 Kz",
  },
  {
    id: "preview-2",
    title: "T-Shirt Algodão Premium",
    badge: "Exemplo",
    price: "12 900 Kz",
  },
  {
    id: "preview-3",
    title: "Saco Urbano Minimal",
    badge: "Exemplo",
    price: "19 000 Kz",
  },
  {
    id: "preview-4",
    title: "Boné Linho Atlântico",
    badge: "Exemplo",
    price: "9 500 Kz",
  },
  {
    id: "preview-5",
    title: "Camisa Benguela Studio",
    badge: "Exemplo",
    price: "24 000 Kz",
  },
  {
    id: "preview-6",
    title: "Cinto Pele Artesanal",
    badge: "Exemplo",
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
  inspectorEnabled = true,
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
  const [hoveredSection, setHoveredSection] = useState<
    Exclude<CustomizerFocusSection, "all"> | null
  >(null)

  const canInspect = Boolean(onSelectSection && inspectorEnabled)
  const isCompactViewport = viewport === "mobile"
  const isTabletViewport = viewport === "tablet"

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

  const inspectorProps = (section: Exclude<CustomizerFocusSection, "all">) => {
    if (!canInspect) return {}
    return {
      role: "button" as const,
      tabIndex: 0,
      "aria-label": `Selecionar secção: ${SECTION_LABELS[section]}`,
      onMouseEnter: () => setHoveredSection(section),
      onMouseLeave: () =>
        setHoveredSection((prev) => (prev === section ? null : prev)),
      onClick: (e: React.MouseEvent) => {
        e.stopPropagation()
        onSelectSection?.(section)
      },
      onKeyDown: (e: React.KeyboardEvent) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          e.stopPropagation()
          onSelectSection?.(section)
        }
      },
    }
  }

  const selectableFrame = (section: Exclude<CustomizerFocusSection, "all">) => {
    if (!canInspect) return "relative"
    const isSelected = focusSection === section
    const isHovered = hoveredSection === section && !isSelected
    return `relative cursor-pointer transition-shadow duration-150 ${
      isSelected
        ? "ring-2 ring-[#2563EB] ring-offset-2 ring-offset-white"
        : isHovered
          ? "ring-1 ring-[#2563EB]/70"
          : ""
    }`
  }

  const renderInspectorLabel = (
    section: Exclude<CustomizerFocusSection, "all">
  ) => {
    if (!canInspect) return null
    const isSelected = focusSection === section
    const isHovered = hoveredSection === section
    if (!isSelected && !isHovered) return null
    return (
      <span
        className="pointer-events-none absolute top-1.5 left-1.5 z-20 rounded-[4px] px-1.5 py-0.5 text-[10px] font-medium text-white shadow-sm"
        style={{
          backgroundColor: isSelected ? "#2563EB" : "rgba(37, 99, 235, 0.88)",
        }}
      >
        {SECTION_LABELS[section]}
      </span>
    )
  }

  const catalogGridClass = isCompactViewport
    ? "grid-cols-1"
    : isTabletViewport
      ? "grid-cols-2"
      : featuredColumns === 2
        ? "grid-cols-2"
        : featuredColumns === 4
          ? "grid-cols-4"
          : "grid-cols-3"

  const containerMaxWidth =
    viewport === "mobile"
      ? "max-w-[390px]"
      : viewport === "tablet"
        ? "max-w-[768px]"
        : "max-w-[1040px]"

  return (
    <div className="flex w-full justify-center" data-theme-preview-canvas="true">
      <div
        className={`flex w-full flex-col overflow-hidden rounded-[10px] border shadow-sm transition-all duration-150 ${containerMaxWidth}`}
        style={{
          fontFamily,
          backgroundColor: tokens.bg_canvas,
          borderColor: tokens.border_subtle,
          color: tokens.fg_primary,
        }}
      >
        {/* Global header zone */}
        <div
          className="overflow-hidden"
          style={{ backgroundColor: tokens.bg_surface }}
        >
          {announcement.enabled && (
            <div
              {...inspectorProps("announcement")}
              className={`flex flex-wrap items-center justify-center gap-2 px-4 py-2 text-xs font-medium ${selectableFrame(
                "announcement"
              )}`}
              style={{
                backgroundColor: tokens.announcement_bg,
                color: tokens.announcement_fg,
              }}
            >
              {renderInspectorLabel("announcement")}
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
          )}

          <div
            {...inspectorProps("header")}
            className={`flex flex-col gap-2 px-5 py-3.5 ${selectableFrame(
              "header"
            )}`}
            style={{
              backgroundColor: tokens.bg_canvas,
              color: tokens.fg_primary,
              borderBottom: `1px solid ${tokens.border_subtle}`,
            }}
          >
            {renderInspectorLabel("header")}
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5 min-w-0">
                {logoImage ? (
                  <img
                    src={logoImage}
                    alt={brand.store_name}
                    onError={() => markImageFailed(logoImage)}
                    className="h-7 w-7 rounded-md object-cover shrink-0"
                  />
                ) : (
                  <div
                    className="flex h-7 w-7 shrink-0 items-center justify-center text-xs font-semibold"
                    style={{
                      borderRadius: radius,
                      backgroundColor: tokens.accent_primary,
                      color: tokens.accent_foreground,
                    }}
                  >
                    {brand.store_name.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <span className="truncate text-sm font-semibold tracking-tight">
                  {brand.store_name}
                </span>
              </div>

              {!isCompactViewport && (
                <div className="flex items-center gap-4 text-xs font-medium">
                  {header.nav_links.slice(0, 5).map((item, idx) => (
                    <span
                      key={`${item.label}-${idx}`}
                      className="whitespace-nowrap"
                      style={{ color: tokens.fg_muted }}
                    >
                      {item.label}
                    </span>
                  ))}
                </div>
              )}

              <div className="flex items-center gap-2 text-xs shrink-0">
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
                  Cesto (0)
                </span>
              </div>
            </div>

            {isCompactViewport && header.nav_links.length > 0 && (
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
        </div>

        {/* Template: Página inicial */}
        <div className="flex flex-col gap-5 p-4 sm:p-5">
          {/* Hero */}
          <div
            {...inspectorProps("hero")}
            className={`overflow-hidden ${selectableFrame("hero")}`}
            style={{ borderRadius: radius }}
          >
            {renderInspectorLabel("hero")}

            {hero.layout_variant === "split_showcase" ? (
              <div
                className={`grid gap-5 ${heroCompact ? "p-4" : "p-6"} ${
                  isCompactViewport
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
                    isCompactViewport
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
                    className="text-xl leading-tight font-semibold tracking-tight sm:text-2xl"
                    style={{ color: tokens.fg_primary }}
                  >
                    {hero.headline}
                  </h3>
                  <p
                    className="text-xs leading-relaxed sm:text-[13px]"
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
                    isCompactViewport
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
                  heroCompact ? "min-h-[175px] p-5" : "min-h-[225px] p-8"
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
                  heroCompact ? "min-h-[185px] p-5" : "min-h-[240px] p-8"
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

          {/* Featured collections */}
          <div
            {...inspectorProps("catalog")}
            className={`rounded-lg p-3 sm:p-4 ${selectableFrame("catalog")}`}
            style={{
              backgroundColor: tokens.bg_canvas,
              border: `1px solid ${tokens.border_subtle}`,
            }}
          >
            {renderInspectorLabel("catalog")}
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span
                className="text-xs font-semibold"
                style={{ color: tokens.fg_primary }}
              >
                Coleções em Destaque ({maxCollections} itens ·{" "}
                {featuredColumns} colunas desktop)
              </span>
              <span className="text-[11px]" style={{ color: tokens.fg_muted }}>
                Produtos de pré-visualização (AOA)
              </span>
            </div>

            <div className={`grid gap-3 ${catalogGridClass}`}>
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
                      Produto de pré-visualização
                    </span>
                  </div>
                  <div>
                    <div
                      className="truncate text-xs font-medium"
                      style={{ color: tokens.fg_primary }}
                    >
                      {item.title}
                    </div>
                    <div className="mt-1.5 flex items-center justify-between">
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

          {/* Editorial story */}
          {storyEnabled && (
            <div
              {...inspectorProps("editorial")}
              className={`rounded-lg p-5 ${selectableFrame("editorial")}`}
              style={{
                backgroundColor: tokens.bg_surface,
                border: `1px solid ${tokens.border_subtle}`,
              }}
            >
              {renderInspectorLabel("editorial")}
              <div
                className={`grid gap-4 ${
                  isCompactViewport || storyCentered
                    ? "grid-cols-1 text-center"
                    : "grid-cols-12 items-center"
                }`}
              >
                <div
                  className={
                    isCompactViewport || storyCentered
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
                    isCompactViewport || storyCentered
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
          )}
        </div>

        {/* Global footer zone */}
        <div
          {...inspectorProps("footer")}
          className={`flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-[11px] ${selectableFrame(
            "footer"
          )}`}
          style={{
            borderTop: `1px solid ${tokens.border_subtle}`,
            color: tokens.fg_muted,
            backgroundColor: tokens.bg_surface,
          }}
        >
          {renderInspectorLabel("footer")}
          <span>© {footer.copyright_owner}</span>
          <span>Powered by Mindshop</span>
        </div>
      </div>
    </div>
  )
}
