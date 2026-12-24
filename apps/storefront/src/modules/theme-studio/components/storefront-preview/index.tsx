"use client"

import type {
  SectionInstance,
  ThemeSettings,
} from "@lib/theme-engine/contracts"
import {
  buildThemeCssVars,
  PRODUCT_SAMPLES,
} from "@modules/theme-studio/lib/theme-presets"
import {
  compactPreviewAssetSrc,
  thumbnailAssetSrc,
} from "@modules/theme-studio/lib/thumbnail-assets"
import {
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Heart,
  Mail,
  Menu,
  MoveUpRight,
  PencilLine,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
  UserRound,
} from "lucide-react"
import type { CSSProperties, ReactNode } from "react"

export type PreviewSection =
  | "announcement"
  | "header"
  | "hero"
  | "catalog"
  | "editorial"
  | "footer"

export type PreviewViewport = "desktop" | "mobile"

type StorefrontPreviewProps = {
  settings: ThemeSettings
  sections?: SectionInstance[]
  viewport?: PreviewViewport
  selectedSection?: PreviewSection | null
  onSelectSection?: (section: PreviewSection) => void
  onAddBlock?: (section: PreviewSection) => void
  editable?: boolean
  displayMode?: "full" | "overview"
  className?: string
}

const SECTION_LABELS: Record<PreviewSection, string> = {
  announcement: "Barra de anúncios",
  header: "Cabeçalho",
  hero: "Hero",
  catalog: "Coleção em destaque",
  editorial: "História da marca",
  footer: "Rodapé",
}

const CATALOG_FILTERS = ["Todos", "Novidades", "Essenciais", "Acessórios"]

const PAYMENT_LABELS = ["Visa", "Mastercard", "Multicaixa", "Express"]

function isSectionEnabled(
  sections: SectionInstance[] | undefined,
  type: SectionInstance["type"]
) {
  if (!sections || sections.length === 0) return true
  const found = sections.find((section) => section.type === type)
  return found ? found.enabled : true
}

function StoreMark({
  settings,
  size = "md",
}: {
  settings: ThemeSettings
  size?: "sm" | "md"
}) {
  const { brand, tokens } = settings
  const box =
    size === "sm" ? "h-8 w-8 text-[11px]" : "h-10 w-10 text-[12px]"

  if (brand.logo_url) {
    return (
      <img
        src={brand.logo_url}
        alt={brand.store_name}
        className={`${box} shrink-0 object-contain`}
        style={{ borderRadius: "var(--shop-radius)" }}
      />
    )
  }

  return (
    <span
      className={`flex ${box} shrink-0 items-center justify-center font-semibold`}
      style={{
        background: tokens.accent_primary,
        color: tokens.accent_foreground,
        borderRadius: "var(--shop-radius)",
      }}
    >
      {brand.store_name.slice(0, 2).toUpperCase()}
    </span>
  )
}

function EditableRegion({
  id,
  editable,
  selected,
  onSelect,
  onAddBlock,
  children,
}: {
  id: PreviewSection
  editable: boolean
  selected: boolean
  onSelect?: (section: PreviewSection) => void
  onAddBlock?: (section: PreviewSection) => void
  children: ReactNode
}) {
  if (!editable) {
    return <div>{children}</div>
  }

  const floatingPill = id === "announcement" || id === "header"

  return (
    <div
      className={`shop-edit-region group/section ${selected ? "is-selected" : ""}`}
      role="group"
      tabIndex={0}
      aria-label={`Editar ${SECTION_LABELS[id]}`}
      onClick={(event) => {
        event.stopPropagation()
        onSelect?.(id)
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault()
          onSelect?.(id)
        }
      }}
    >
      {children}

      {selected && (
        <button
          type="button"
          aria-label={`Personalizar ${SECTION_LABELS[id]}`}
          onClick={(event) => {
            event.stopPropagation()
            ;(onAddBlock ?? onSelect)?.(id)
          }}
          className={`shop-edit-pill ${floatingPill ? "is-floating" : ""}`}
        >
          <PencilLine className="h-3.5 w-3.5" strokeWidth={2.3} />
          {SECTION_LABELS[id]}
          <span className="h-3.5 w-px bg-white/35" />
          <span className="font-medium opacity-90">Editar</span>
        </button>
      )}
    </div>
  )
}

export default function StorefrontPreview({
  settings,
  sections,
  viewport = "desktop",
  selectedSection = null,
  onSelectSection,
  onAddBlock,
  editable = false,
  displayMode = "full",
  className = "",
}: StorefrontPreviewProps) {
  const { tokens, brand, announcement, header, hero, editorial, footer } =
    settings
  const mobile = viewport === "mobile"
  const compactPreview = displayMode === "overview"
  const heroImageSrc = hero.image_url
    ? compactPreview
      ? compactPreviewAssetSrc(hero.image_url)
      : hero.image_url
    : ""
  const style = buildThemeCssVars(tokens) as CSSProperties
  const showEditorial = isSectionEnabled(sections, "brand_story")
  const catalogSection = sections?.find(
    (section) => section.type === "featured_collections"
  )
  const catalogColumns =
    Number(catalogSection?.settings.columns ?? 4) === 3 ? 3 : 4
  const catalogMax = Math.min(
    4,
    Math.max(3, Number(catalogSection?.settings.max_collections ?? 4))
  )
  const catalogProducts = PRODUCT_SAMPLES.slice(0, catalogMax)
  const featuredProduct = PRODUCT_SAMPLES[0]
  const primaryCtaClass =
    "inline-flex h-11 items-center justify-center gap-2 rounded-[var(--shop-radius)] px-5 text-[12.5px] font-semibold transition-colors"
  const primaryCtaStyle: CSSProperties = {
    background: "var(--shop-accent)",
    color: "var(--shop-accent-fg)",
  }

  return (
    <div
      className={`shop-preview ${mobile ? "is-mobile" : "is-desktop"} ${className}`}
      style={style}
      data-testid="storefront-preview"
      data-viewport={viewport}
    >
      <div
        className="min-h-full bg-[var(--shop-bg)] text-[var(--shop-fg)] antialiased"
        style={{ fontFamily: "var(--shop-font-body)" }}
      >
        {announcement.enabled && (
          <EditableRegion
            id="announcement"
            editable={editable}
            selected={selectedSection === "announcement"}
            onSelect={onSelectSection}
            onAddBlock={onAddBlock}
          >
            <div
              className={`flex items-center justify-center gap-x-2 bg-[var(--shop-announcement-bg)] px-4 text-center text-[var(--shop-announcement-fg)] ${
                mobile ? "min-h-9 py-2 text-[10.5px]" : "min-h-10 py-2 text-[11.5px]"
              }`}
              style={{ letterSpacing: "0.01em" }}
            >
              {announcement.badge && (
                <span
                  className="inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.09em]"
                  style={{
                    background: "var(--shop-announcement-badge-bg)",
                    color: "var(--shop-announcement-badge-fg)",
                  }}
                >
                  {announcement.badge}
                </span>
              )}
              <span className="min-w-0 truncate font-medium">
                {announcement.text}
              </span>
              {!mobile && (
                <MoveUpRight className="h-3 w-3 shrink-0 opacity-70" />
              )}
            </div>
          </EditableRegion>
        )}

        <EditableRegion
          id="header"
          editable={editable}
          selected={selectedSection === "header"}
          onSelect={onSelectSection}
          onAddBlock={onAddBlock}
        >
          <header className="relative z-10 border-b border-[var(--shop-border)] bg-[var(--shop-surface)]">
            <div
              className={`shop-container flex items-center justify-between gap-4 ${
                mobile ? "h-[62px]" : "h-[72px]"
              }`}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="shop-menu-toggle h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--shop-subtle)] text-[var(--shop-fg)]">
                  <Menu className="h-[18px] w-[18px]" strokeWidth={1.9} />
                </span>
                <div className="flex min-w-0 items-center gap-2.5">
                  <StoreMark
                    settings={settings}
                    size={mobile ? "sm" : "md"}
                  />
                  <span
                    className={`truncate font-semibold tracking-[-0.035em] ${
                      mobile ? "text-[16px]" : "text-[19px]"
                    }`}
                    style={{ fontFamily: "var(--shop-font-display)" }}
                  >
                    {brand.store_name}
                  </span>
                </div>
              </div>

              <nav
                aria-label="Navegação da loja"
                className="shop-nav min-w-0 flex-1 justify-center"
              >
                {header.nav_links.slice(0, 5).map((link, idx) => (
                  <span
                    key={`${link.label}-${idx}`}
                    className="relative inline-flex h-8 shrink-0 items-center whitespace-nowrap text-[13px] font-medium"
                    style={{
                      color:
                        idx === 0 ? "var(--shop-fg)" : "var(--shop-muted)",
                    }}
                  >
                    {link.label}
                    {idx === 0 && (
                      <span
                        className="absolute inset-x-0 bottom-0 h-[2px] rounded-full"
                        style={{ background: "var(--shop-accent)" }}
                      />
                    )}
                  </span>
                ))}
              </nav>

              <div className="flex shrink-0 items-center gap-1">
                {header.show_search && !mobile && (
                  <span className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--shop-fg)]">
                    <Search className="h-[17px] w-[17px]" strokeWidth={1.9} />
                  </span>
                )}
                <span className="shop-util-user h-9 w-9 items-center justify-center rounded-full text-[var(--shop-fg)]">
                  <UserRound className="h-[17px] w-[17px]" strokeWidth={1.9} />
                </span>
                <span className="relative flex h-9 w-9 items-center justify-center rounded-full text-[var(--shop-fg)]">
                  <ShoppingBag className="h-[17px] w-[17px]" strokeWidth={1.9} />
                  <span
                    className="absolute right-0 top-0 flex h-[17px] min-w-[17px] items-center justify-center rounded-full px-1 text-[9px] font-bold leading-none"
                    style={{
                      background: "var(--shop-accent)",
                      color: "var(--shop-accent-fg)",
                    }}
                  >
                    2
                  </span>
                </span>
              </div>
            </div>
          </header>
        </EditableRegion>

        <EditableRegion
          id="hero"
          editable={editable}
          selected={selectedSection === "hero"}
          onSelect={onSelectSection}
          onAddBlock={onAddBlock}
        >
          <section className="relative overflow-hidden bg-[var(--shop-bg)]">
            {hero.layout_variant === "full_bleed" && (
              <div
                className={`relative isolate flex items-center overflow-hidden ${
                  mobile
                    ? "min-h-[430px]"
                    : compactPreview
                      ? "min-h-[420px]"
                      : "min-h-[480px]"
                }`}
              >
                {heroImageSrc ? (
                  <img
                    src={heroImageSrc}
                    alt=""
                    fetchPriority="high"
                    decoding="async"
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                ) : (
                  <div
                    className="absolute inset-0"
                    style={{ background: "var(--shop-accent-soft)" }}
                  />
                )}
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      "linear-gradient(100deg, rgba(5,8,7,0.9) 0%, rgba(5,8,7,0.68) 42%, rgba(5,8,7,0.22) 100%)",
                  }}
                />
                <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-black/45 to-transparent" />

                <div
                  className={`shop-container relative z-10 ${
                    mobile ? "py-10" : "py-14"
                  }`}
                >
                  <div className="flex max-w-[660px] flex-col items-start gap-4">
                    <div className="flex flex-wrap items-center gap-2">
                      {hero.eyebrow && (
                        <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/75">
                          {hero.eyebrow}
                        </span>
                      )}
                      {hero.badge && (
                        <span
                          className="rounded-full px-2.5 py-1 text-[10px] font-semibold"
                          style={primaryCtaStyle}
                        >
                          {hero.badge}
                        </span>
                      )}
                    </div>

                    <h1
                      className="shop-hero-title max-w-[620px] text-balance font-semibold text-white"
                      style={{ fontFamily: "var(--shop-font-display)" }}
                    >
                      {hero.headline}
                    </h1>

                    <p className="shop-lead max-w-[500px] text-pretty text-white/80">
                      {hero.subheadline}
                    </p>

                    <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-3">
                      <span
                        className={primaryCtaClass}
                        style={{
                          ...primaryCtaStyle,
                          boxShadow: "0 18px 36px -16px rgba(0,0,0,0.7)",
                        }}
                      >
                        {hero.cta_label}
                        <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.2} />
                      </span>
                      {!compactPreview && (
                        <span className="inline-flex items-center gap-2 text-[11.5px] font-medium text-white/85">
                          <span
                            className="flex items-center gap-0.5"
                            style={{ color: "#f5c451" }}
                          >
                            {Array.from({ length: 5 }).map((_, idx) => (
                              <Star
                                key={idx}
                                className="h-3 w-3 fill-current"
                                aria-hidden="true"
                              />
                            ))}
                          </span>
                          <span>4,9 · +2.400 clientes</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {hero.layout_variant === "ribbon_card" && (
              <div className="shop-container shop-section-y">
                <div
                  className="relative overflow-hidden border border-[var(--shop-border)] bg-[var(--shop-surface)] shadow-[0_34px_80px_-42px_rgba(15,23,42,0.4)]"
                  style={{ borderRadius: "var(--shop-radius-lg)" }}
                >
                  <div
                    className="relative overflow-hidden"
                    style={{
                      height: mobile
                        ? 210
                        : compactPreview
                          ? 220
                          : "clamp(260px, 34cqw, 420px)",
                    }}
                  >
                    {heroImageSrc ? (
                      <img
                        src={heroImageSrc}
                        alt=""
                        fetchPriority="high"
                        decoding="async"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div
                        className="h-full w-full"
                        style={{ background: "var(--shop-accent-soft)" }}
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />
                    <span
                      className="absolute left-4 top-4 inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-semibold sm:left-5 sm:top-5"
                      style={primaryCtaStyle}
                    >
                      {hero.badge || hero.eyebrow}
                    </span>
                  </div>

                  <div
                    className={`relative border-t border-[var(--shop-border)] bg-[var(--shop-surface)] ${
                      mobile
                        ? "mx-3 -mt-10 mb-3 px-5 py-6"
                        : "mx-6 -mt-14 mb-6 max-w-[560px] px-7 py-7 sm:mx-8 sm:px-8"
                    }`}
                    style={{
                      borderRadius: "var(--shop-radius-lg)",
                      boxShadow: "0 24px 54px -28px rgba(15,23,42,0.4)",
                    }}
                  >
                    <p
                      className="text-[10px] font-semibold uppercase tracking-[0.18em]"
                      style={{ color: "var(--shop-accent)" }}
                    >
                      {hero.eyebrow}
                    </p>
                    <h1
                      className="shop-hero-title mt-2.5 max-w-[520px] text-balance font-semibold"
                      style={{ fontFamily: "var(--shop-font-display)" }}
                    >
                      {hero.headline}
                    </h1>
                    {!compactPreview && (
                      <p className="shop-lead mt-3 max-w-[480px] text-pretty text-[var(--shop-muted)]">
                        {hero.subheadline}
                      </p>
                    )}
                    <div className="mt-5 flex flex-wrap items-center gap-4">
                      <span
                        className={primaryCtaClass}
                        style={primaryCtaStyle}
                      >
                        {hero.cta_label}
                        <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.2} />
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--shop-muted)]">
                        <Truck className="h-3.5 w-3.5" />
                        Envio em 24–48h
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {hero.layout_variant === "split_showcase" && (
              <div className="shop-container shop-section-y">
                <div className="shop-hero-split">
                  <div className="flex flex-col items-start gap-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em]"
                        style={{ color: "var(--shop-accent)" }}
                      >
                        <span
                          className="h-px w-5"
                          style={{ background: "var(--shop-accent)" }}
                        />
                        {hero.eyebrow}
                      </span>
                      {hero.badge && (
                        <span
                          className="rounded-full px-2.5 py-0.5 text-[10px] font-semibold"
                          style={{
                            background: "var(--shop-accent-soft)",
                            color: "var(--shop-fg)",
                          }}
                        >
                          {hero.badge}
                        </span>
                      )}
                    </div>

                    <h1
                      className="shop-hero-title max-w-[600px] text-balance font-semibold"
                      style={{ fontFamily: "var(--shop-font-display)" }}
                    >
                      {hero.headline}
                    </h1>

                    <p className="shop-lead max-w-[480px] text-pretty text-[var(--shop-muted)]">
                      {hero.subheadline}
                    </p>

                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-3">
                      <span
                        className={primaryCtaClass}
                        style={primaryCtaStyle}
                      >
                        {hero.cta_label}
                        <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.2} />
                      </span>
                      {!compactPreview && (
                        <span className="inline-flex items-center gap-2 text-[11px] text-[var(--shop-muted)]">
                          <span
                            className="flex items-center gap-0.5"
                            style={{ color: "var(--shop-accent)" }}
                          >
                            {Array.from({ length: 5 }).map((_, idx) => (
                              <Star
                                key={idx}
                                className="h-3 w-3 fill-current"
                                aria-hidden="true"
                              />
                            ))}
                          </span>
                          4,9 de 128 avaliações
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="relative">
                    <div
                      className="relative overflow-hidden bg-[var(--shop-subtle)]"
                      style={{
                        borderRadius: "var(--shop-radius-lg)",
                        aspectRatio: mobile ? "4 / 3.2" : "4 / 4.45",
                      }}
                    >
                      {heroImageSrc ? (
                      <img
                        src={heroImageSrc}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover"
                      />
                      ) : null}
                      {hero.badge && (
                        <span
                          className="absolute left-4 top-4 rounded-full px-3 py-1.5 text-[10px] font-semibold shadow-sm"
                          style={primaryCtaStyle}
                        >
                          {hero.badge}
                        </span>
                      )}
                    </div>

                    {!mobile && !compactPreview && (
                      <div
                        className="absolute -bottom-5 left-4 flex w-[236px] items-center gap-3 border border-[var(--shop-border)] bg-[var(--shop-surface)] p-2.5 shadow-[0_24px_50px_-24px_rgba(15,23,42,0.45)]"
                        style={{ borderRadius: "var(--shop-radius)" }}
                      >
                      <img
                        src={featuredProduct.image}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="h-14 w-12 shrink-0 object-cover"
                          style={{
                            borderRadius:
                              "calc(var(--shop-radius) * 0.75)",
                          }}
                        />
                        <div className="min-w-0">
                          <p
                            className="text-[9px] font-semibold uppercase tracking-[0.12em]"
                            style={{ color: "var(--shop-accent)" }}
                          >
                            Mais vendido
                          </p>
                          <p className="mt-0.5 truncate text-[11.5px] font-semibold">
                            {featuredProduct.title}
                          </p>
                          <p className="mt-0.5 text-[10.5px] text-[var(--shop-muted)]">
                            {featuredProduct.price}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </section>
        </EditableRegion>

        <div className="border-b border-[var(--shop-border)] bg-[var(--shop-surface)]">
          <div className="shop-container grid grid-cols-3 divide-x divide-[var(--shop-border)]">
            {[
              {
                icon: Truck,
                title: "Envio expresso",
                shortTitle: "Envio 24h",
                detail: "24–48h em Luanda",
              },
              {
                icon: RotateCcw,
                title: "Devoluções grátis",
                shortTitle: "Devoluções",
                detail: "Até 30 dias",
              },
              {
                icon: ShieldCheck,
                title: "Pagamento seguro",
                shortTitle: "Pagamento",
                detail: "Multicaixa e cartão",
              },
            ].map((item) => {
              const Icon = item.icon
              return (
                <div
                  key={item.title}
                  className={`flex items-center justify-center ${
                    mobile
                      ? "flex-col gap-1.5 px-1.5 py-3 text-center"
                      : "gap-2.5 px-4 py-4"
                  }`}
                >
                  <span
                    className={`flex shrink-0 items-center justify-center rounded-full ${
                      mobile ? "h-7 w-7" : "h-8 w-8"
                    }`}
                    style={{
                      background: "var(--shop-accent-soft)",
                      color: "var(--shop-fg)",
                    }}
                  >
                    <Icon className="h-3.5 w-3.5" strokeWidth={1.9} />
                  </span>
                  <span className="min-w-0">
                    <span
                      className={
                        mobile
                          ? "block whitespace-nowrap text-[10px] font-semibold leading-tight tracking-[-0.01em]"
                          : "block truncate text-[11.5px] font-semibold tracking-[-0.01em]"
                      }
                    >
                      {mobile ? item.shortTitle : item.title}
                    </span>
                    {!mobile && (
                      <span className="mt-0.5 block truncate text-[10px] text-[var(--shop-muted)]">
                        {item.detail}
                      </span>
                    )}
                  </span>
                </div>
              )
            })}
          </div>
        </div>

        <EditableRegion
          id="catalog"
          editable={editable}
          selected={selectedSection === "catalog"}
          onSelect={onSelectSection}
          onAddBlock={onAddBlock}
        >
          <section className="shop-container shop-section-y">
            <div className="flex flex-col gap-5">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <p
                    className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em]"
                    style={{ color: "var(--shop-accent)" }}
                  >
                    <span
                      className="h-px w-5"
                      style={{ background: "var(--shop-accent)" }}
                    />
                    Seleção da loja
                  </p>
                  <h2
                    className="shop-section-title mt-2.5 font-semibold"
                    style={{ fontFamily: "var(--shop-font-display)" }}
                  >
                    Produtos
                  </h2>
                  <p className="shop-lead mt-2 max-w-[480px] text-pretty text-[var(--shop-muted)]">
                    Essenciais com acabamento cuidado, escolhidos para durar.
                  </p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 pb-1 text-[11.5px] font-semibold text-[var(--shop-fg)]">
                  Ver todos
                  <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2} />
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--shop-border)] pb-3">
                <div className="flex min-w-0 items-center gap-1.5 overflow-hidden">
                  {CATALOG_FILTERS.map((filter, idx) => (
                    <span
                      key={filter}
                      className="inline-flex h-7 shrink-0 items-center rounded-full px-3 text-[10.5px] font-semibold"
                      style={
                        idx === 0
                          ? {
                              background: "var(--shop-accent)",
                              color: "var(--shop-accent-fg)",
                            }
                          : {
                              background: "var(--shop-subtle)",
                              color: "var(--shop-muted)",
                            }
                      }
                    >
                      {filter}
                    </span>
                  ))}
                </div>
                {!mobile && (
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--shop-muted)]">
                    Ordenar por
                    <span className="font-semibold text-[var(--shop-fg)]">
                      Destaques
                    </span>
                    <ChevronDown className="h-3 w-3" />
                  </span>
                )}
              </div>

              <div
                className="shop-product-grid"
                data-columns={catalogColumns}
              >
                {catalogProducts.map((product) => (
                  <article
                    key={product.id}
                    className="group/product min-w-0"
                  >
                    <div
                      className="relative overflow-hidden bg-[var(--shop-subtle)]"
                      style={{
                        borderRadius: "var(--shop-radius-lg)",
                      }}
                    >
                      <div className="aspect-[4/5] w-full overflow-hidden">
                      <img
                        src={
                          compactPreview
                            ? thumbnailAssetSrc(product.image)
                            : product.image
                        }
                        alt={product.title}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover/product:scale-[1.045]"
                      />
                      </div>

                      {product.badge && (
                        <span
                          className="absolute left-3 top-3 rounded-full border border-black/5 bg-[var(--shop-surface)] px-2.5 py-1 text-[9.5px] font-semibold tracking-[0.01em] text-[var(--shop-fg)] shadow-[0_4px_12px_-4px_rgba(15,23,42,0.25)]"
                        >
                          {product.badge}
                        </span>
                      )}

                      <span className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full border border-black/5 bg-[var(--shop-surface)] text-[var(--shop-fg)] shadow-[0_4px_12px_-4px_rgba(15,23,42,0.25)]">
                        <Heart className="h-3.5 w-3.5" strokeWidth={1.9} />
                      </span>

                      <span className="pointer-events-none absolute inset-x-3 bottom-3 hidden h-10 translate-y-2 items-center justify-center gap-1.5 rounded-[var(--shop-radius)] bg-[var(--shop-surface)] text-[11.5px] font-semibold text-[var(--shop-fg)] opacity-0 shadow-[0_14px_32px_-14px_rgba(15,23,42,0.55)] transition-all duration-300 group-hover/product:translate-y-0 group-hover/product:opacity-100 md:flex">
                        <ShoppingBag
                          className="h-3.5 w-3.5"
                          strokeWidth={1.9}
                        />
                        Adicionar ao carrinho
                      </span>
                    </div>

                    <div className="mt-3.5 flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1 text-[10px] font-medium text-[var(--shop-muted)]">
                          <Star
                            className="h-3 w-3 fill-current"
                            style={{ color: "var(--shop-accent)" }}
                            aria-hidden="true"
                          />
                          {product.rating.toFixed(1)}
                          <span>({product.reviews})</span>
                        </div>
                        <h3 className="mt-1.5 truncate text-[13px] font-semibold tracking-[-0.01em]">
                          {product.title}
                        </h3>
                        {!mobile && (
                          <p className="mt-1 truncate text-[10.5px] text-[var(--shop-muted)]">
                            {product.subtitle}
                          </p>
                        )}
                        <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <span className="text-[13px] font-semibold tabular-nums">
                            {product.price}
                          </span>
                          {product.compare_at_price && (
                            <span className="text-[10.5px] text-[var(--shop-muted)] line-through tabular-nums">
                              {product.compare_at_price}
                            </span>
                          )}
                        </div>
                        <div className="mt-2 flex items-center gap-1.5">
                          {product.colors.map((color) => (
                            <span
                              key={color}
                              className="h-2.5 w-2.5 rounded-full border border-black/15"
                              style={{ background: color }}
                            />
                          ))}
                        </div>
                      </div>

                      <span
                        className="mt-5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                        style={{
                          background: "var(--shop-accent-soft)",
                          color: "var(--shop-fg)",
                        }}
                      >
                        <Plus className="h-3.5 w-3.5" strokeWidth={2} />
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>
        </EditableRegion>

        {showEditorial && (
          <EditableRegion
            id="editorial"
            editable={editable}
            selected={selectedSection === "editorial"}
            onSelect={onSelectSection}
            onAddBlock={onAddBlock}
          >
            <section className="border-y border-[var(--shop-border)] bg-[var(--shop-surface)]">
              <div className="shop-container shop-editorial-grid shop-section-y">
                <div className="relative">
                  <div
                    className="overflow-hidden bg-[var(--shop-subtle)]"
                    style={{
                      borderRadius: "var(--shop-radius-lg)",
                      aspectRatio: mobile ? "4 / 3.1" : "4 / 3.6",
                    }}
                  >
                    {editorial.image_url ? (
                    <img
                      src={
                        compactPreview
                          ? compactPreviewAssetSrc(editorial.image_url)
                          : editorial.image_url
                      }
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover"
                    />
                    ) : null}
                  </div>
                  {!mobile && (
                    <span className="absolute bottom-4 left-4 rounded-full border border-black/5 bg-[var(--shop-surface)] px-3 py-1.5 text-[9.5px] font-semibold uppercase tracking-[0.12em] text-[var(--shop-fg)] shadow-sm">
                      Feito com cuidado
                    </span>
                  )}
                </div>

                <div>
                  <p
                    className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em]"
                    style={{ color: "var(--shop-accent)" }}
                  >
                    <span
                      className="h-px w-5"
                      style={{ background: "var(--shop-accent)" }}
                    />
                    A nossa história
                  </p>
                  <h2
                    className="shop-editorial-title mt-4 text-balance font-semibold"
                    style={{ fontFamily: "var(--shop-font-display)" }}
                  >
                    {editorial.title}
                  </h2>
                  <p className="shop-lead mt-4 max-w-[520px] text-pretty text-[var(--shop-muted)]">
                    {editorial.body}
                  </p>
                  <span
                    className="mt-7 inline-flex h-10 items-center gap-2 rounded-[var(--shop-radius)] border px-4 text-[12px] font-semibold"
                    style={{
                      borderColor: "var(--shop-border)",
                      color: "var(--shop-fg)",
                    }}
                  >
                    Conhecer a marca
                    <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2} />
                  </span>
                </div>
              </div>
            </section>
          </EditableRegion>
        )}

        <EditableRegion
          id="footer"
          editable={editable}
          selected={selectedSection === "footer"}
          onSelect={onSelectSection}
          onAddBlock={onAddBlock}
        >
          <footer className="bg-[var(--shop-surface)]">
            <div
              className={`shop-container ${
                mobile ? "pb-5 pt-9" : "pb-6 pt-14"
              }`}
            >
              <div className="shop-footer-grid">
                <div>
                  <div className="flex items-center gap-2.5">
                    <StoreMark settings={settings} size="sm" />
                    <span
                      className="text-[17px] font-semibold tracking-[-0.03em]"
                      style={{ fontFamily: "var(--shop-font-display)" }}
                    >
                      {brand.store_name}
                    </span>
                  </div>
                  {brand.tagline && (
                    <p className="mt-3.5 max-w-[280px] text-[11.5px] leading-relaxed text-[var(--shop-muted)]">
                      {brand.tagline}
                    </p>
                  )}
                  <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-[var(--shop-border)] px-3 py-1.5 text-[10px] font-medium text-[var(--shop-muted)]">
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ background: "var(--shop-accent)" }}
                    />
                    Loja online ativa
                  </div>
                </div>

                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--shop-muted)]">
                    Explorar
                  </p>
                  <div className="mt-4 flex flex-col items-start gap-2.5">
                    {header.nav_links.map((link, idx) => (
                      <span
                        key={`${link.href}-${idx}`}
                        className="text-[12px] font-medium text-[var(--shop-fg)]"
                      >
                        {link.label}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <p
                    className="text-[16px] font-semibold tracking-[-0.025em]"
                    style={{ fontFamily: "var(--shop-font-display)" }}
                  >
                    Novidades primeiro.
                  </p>
                  <p className="mt-1.5 max-w-[320px] text-[11.5px] leading-relaxed text-[var(--shop-muted)]">
                    Lançamentos e ofertas privadas, uma vez por semana.
                  </p>
                  <div
                    className="mt-3.5 flex h-11 items-center gap-2 rounded-[var(--shop-radius)] border bg-[var(--shop-bg)] p-1 pl-3.5"
                    style={{ borderColor: "var(--shop-border)" }}
                  >
                    <Mail className="h-3.5 w-3.5 shrink-0 text-[var(--shop-muted)]" />
                    <span className="min-w-0 flex-1 truncate text-[11.5px] text-[var(--shop-muted)]">
                      o.teu@email.com
                    </span>
                    <span
                      className="inline-flex h-full shrink-0 items-center rounded-[calc(var(--shop-radius)-2px)] px-3.5 text-[11.5px] font-semibold"
                      style={primaryCtaStyle}
                    >
                      Subscrever
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-10 flex flex-col gap-4 border-t border-[var(--shop-border)] pt-5 text-[10.5px] text-[var(--shop-muted)] md:flex-row md:items-center md:justify-between">
                <span>
                  © {new Date().getFullYear()} {footer.copyright_owner}. Todos
                  os direitos reservados.
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {PAYMENT_LABELS.map((label) => (
                    <span
                      key={label}
                      className="rounded-md border px-1.5 py-0.5 text-[9px] font-semibold tracking-[0.02em] text-[var(--shop-fg)]"
                      style={{ borderColor: "var(--shop-border)" }}
                    >
                      {label}
                    </span>
                  ))}
                </div>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ background: "var(--shop-accent)" }}
                  />
                  Powered by MyShop
                </span>
              </div>
            </div>
          </footer>
        </EditableRegion>
      </div>
    </div>
  )
}
