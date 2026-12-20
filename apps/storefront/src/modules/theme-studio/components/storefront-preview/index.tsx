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
  Menu,
  MoveUpRight,
  Plus,
  Search,
  ShoppingBag,
  UserRound,
} from "lucide-react"
import React from "react"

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

function isSectionEnabled(
  sections: SectionInstance[] | undefined,
  type: SectionInstance["type"]
) {
  if (!sections || sections.length === 0) return true
  const found = sections.find((section) => section.type === type)
  return found ? found.enabled : true
}

function EditableRegion({
  id,
  editable,
  selected,
  viewport,
  onSelect,
  onAddBlock,
  children,
}: {
  id: PreviewSection
  editable: boolean
  selected: boolean
  viewport: PreviewViewport
  onSelect?: (section: PreviewSection) => void
  onAddBlock?: (section: PreviewSection) => void
  children: React.ReactNode
}) {
  if (!editable) {
    return <div>{children}</div>
  }

  return (
    <div
      className={`group/section relative cursor-pointer outline-none transition-shadow ${
        selected
          ? "z-20 shadow-[inset_0_0_0_2px_#2F6BFF]"
          : "hover:shadow-[inset_0_0_0_2px_rgba(47,107,255,0.38)] focus-visible:shadow-[inset_0_0_0_2px_#2F6BFF]"
      }`}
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
        <>
          <span className="pointer-events-none absolute left-3 top-3 z-30 inline-flex items-center gap-1.5 rounded-lg bg-[#2F6BFF] px-2.5 py-1 text-[11px] font-semibold text-white shadow-[0_2px_8px_rgba(47,107,255,0.35)]">
            {SECTION_LABELS[id]}
          </span>
          <span
            className={`pointer-events-none absolute bottom-0 left-1/2 z-30 h-1 w-1/2 -translate-x-1/2 ${viewport === "mobile" ? "hidden" : ""}`}
          />
          {onAddBlock && (
            <button
              type="button"
              aria-label={`Personalizar ${SECTION_LABELS[id]}`}
              onClick={(event) => {
                event.stopPropagation()
                onAddBlock(id)
              }}
              className="absolute -bottom-3 left-1/2 z-40 flex h-7 w-7 -translate-x-1/2 items-center justify-center rounded-full bg-[#2F6BFF] text-white shadow-[0_2px_10px_rgba(47,107,255,0.45)] transition-transform hover:scale-105"
            >
              <Plus className="h-4 w-4" strokeWidth={2.4} />
            </button>
          )}
        </>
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
  const style = buildThemeCssVars(tokens) as React.CSSProperties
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

  return (
    <div
      className={`shop-preview ${mobile ? "is-mobile" : "is-desktop"} ${className}`}
      style={style}
      data-testid="storefront-preview"
      data-viewport={viewport}
    >
      <div
        className="min-h-full bg-[var(--shop-bg)] text-[var(--shop-fg)]"
        style={{ fontFamily: "var(--shop-font-body)" }}
      >
        {announcement.enabled && (
          <EditableRegion
            id="announcement"
            editable={editable}
            selected={selectedSection === "announcement"}
            viewport={viewport}
            onSelect={onSelectSection}
            onAddBlock={onAddBlock}
          >
            <div
              className={`flex items-center justify-center gap-2 bg-[var(--shop-announcement-bg)] px-4 text-center text-[var(--shop-announcement-fg)] ${
                mobile ? "min-h-8 py-1.5 text-[10px]" : "min-h-9 py-2 text-[11px]"
              }`}
              style={{ letterSpacing: "0.01em" }}
            >
              {announcement.badge && (
                <span
                  className="inline-flex items-center rounded-full px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.08em]"
                  style={{
                    background: "var(--shop-announcement-badge-bg)",
                    color: "var(--shop-announcement-badge-fg)",
                  }}
                >
                  {announcement.badge}
                </span>
              )}
              <span className="truncate font-medium">{announcement.text}</span>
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
          viewport={viewport}
          onSelect={onSelectSection}
          onAddBlock={onAddBlock}
        >
          <header
            className={`relative z-10 flex items-center justify-between gap-4 border-b border-[var(--shop-border)] bg-[var(--shop-surface)] ${
              mobile ? "h-14 px-4" : "h-[68px] px-7"
            }`}
          >
            {mobile ? (
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--shop-subtle)] text-[var(--shop-fg)]">
                <Menu className="h-[18px] w-[18px]" />
              </span>
            ) : null}

            <div className="flex min-w-0 shrink-0 items-center gap-2.5">
              {brand.logo_url ? (
                <img
                  src={brand.logo_url}
                  alt={brand.store_name}
                  className={`${mobile ? "h-7 w-7" : "h-8 w-8"} rounded-[var(--shop-radius)] object-cover`}
                />
              ) : (
                <span
                  className={`flex ${mobile ? "h-7 w-7 text-[11px]" : "h-8 w-8 text-xs"} items-center justify-center font-semibold`}
                  style={{
                    background: "var(--shop-accent)",
                    color: "var(--shop-accent-fg)",
                    borderRadius: "var(--shop-radius)",
                  }}
                >
                  {brand.store_name.slice(0, 2).toUpperCase()}
                </span>
              )}
              <span
                className={`truncate font-semibold tracking-[-0.03em] ${mobile ? "text-[15px]" : "text-[18px]"}`}
                style={{ fontFamily: "var(--shop-font-display)" }}
              >
                {brand.store_name}
              </span>
            </div>

            {!mobile && (
              <nav
                aria-label="Navegação da loja"
                className="hidden min-w-0 flex-1 items-center justify-center gap-7 md:flex"
              >
                {header.nav_links.slice(0, 5).map((link, idx) => (
                  <span
                    key={`${link.label}-${idx}`}
                    className="truncate text-[13px] font-medium text-[var(--shop-fg)] opacity-80"
                  >
                    {link.label}
                  </span>
                ))}
              </nav>
            )}

            <div className="flex shrink-0 items-center gap-1.5">
              {header.show_search && !mobile && (
                <span className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--shop-fg)]">
                  <Search className="h-[17px] w-[17px]" />
                </span>
              )}
              {!mobile && (
                <span className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--shop-fg)]">
                  <UserRound className="h-[17px] w-[17px]" />
                </span>
              )}
              <span className="relative flex h-9 w-9 items-center justify-center rounded-full text-[var(--shop-fg)]">
                <ShoppingBag className="h-[17px] w-[17px]" />
                <span
                  className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-semibold leading-none"
                  style={{
                    background: "var(--shop-accent)",
                    color: "var(--shop-accent-fg)",
                  }}
                >
                  2
                </span>
              </span>
            </div>
          </header>
        </EditableRegion>

        <EditableRegion
          id="hero"
          editable={editable}
          selected={selectedSection === "hero"}
          viewport={viewport}
          onSelect={onSelectSection}
          onAddBlock={onAddBlock}
        >
          <section className="relative overflow-hidden bg-[var(--shop-bg)]">
            {hero.layout_variant === "full_bleed" && (
              <div
                className={`relative flex items-center justify-center overflow-hidden ${
                  mobile
                    ? "min-h-[350px] px-6 py-12"
                    : compactPreview
                      ? "min-h-[430px] px-10 py-12"
                      : "min-h-[470px] px-10 py-16"
                }`}
              >
                {hero.image_url ? (
                  <img
                    src={hero.image_url}
                    alt=""
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                ) : (
                  <div
                    className="absolute inset-0"
                    style={{ background: "var(--shop-accent-soft)" }}
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-b from-black/[0.55] via-black/40 to-black/[0.65]" />
                <div
                  className={`relative z-10 flex w-full flex-col items-center text-center ${
                    mobile ? "max-w-[310px] gap-3" : "max-w-[640px] gap-4"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {hero.eyebrow && (
                      <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-white/75">
                        {hero.eyebrow}
                      </span>
                    )}
                    {hero.badge && (
                      <span className="rounded-full border border-white/25 bg-white/10 px-2.5 py-0.5 text-[10px] font-medium text-white backdrop-blur-sm">
                        {hero.badge}
                      </span>
                    )}
                  </div>
                  <h1
                    className={`text-balance font-semibold leading-[1.03] tracking-[-0.035em] text-white ${
                      mobile ? "text-[31px]" : "text-[48px]"
                    }`}
                    style={{ fontFamily: "var(--shop-font-display)" }}
                  >
                    {hero.headline}
                  </h1>
                  <p
                    className={`text-pretty leading-relaxed text-white/80 ${
                      mobile ? "text-[12.5px]" : "text-[14px]"
                    }`}
                  >
                    {hero.subheadline}
                  </p>
                  <span className="mt-1 inline-flex items-center rounded-full border border-white/[0.65] bg-white/10 px-5 py-2.5 text-[12px] font-semibold text-white backdrop-blur-sm">
                    {hero.cta_label}
                  </span>
                </div>
              </div>
            )}

            {hero.layout_variant === "ribbon_card" && (
              <div
                className={`${
                  mobile
                    ? "px-4 py-6"
                    : compactPreview
                      ? "px-6 py-5"
                      : "px-8 py-10"
                }`}
              >
                <div
                  className="relative overflow-hidden border border-[var(--shop-border)] bg-[var(--shop-surface)] shadow-[0_24px_60px_-32px_rgba(15,23,42,0.28)]"
                  style={{ borderRadius: "var(--shop-radius-lg)" }}
                >
                  <div
                    className={`relative overflow-hidden ${
                      mobile
                        ? "h-[190px]"
                        : compactPreview
                          ? "h-[180px]"
                          : "h-[300px]"
                    }`}
                  >
                    {hero.image_url ? (
                      <img
                        src={hero.image_url}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div
                        className="h-full w-full"
                        style={{ background: "var(--shop-accent-soft)" }}
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/[0.35] via-transparent to-transparent" />
                    <span
                      className="absolute left-5 top-5 inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-semibold"
                      style={{
                        background: "var(--shop-accent)",
                        color: "var(--shop-accent-fg)",
                      }}
                    >
                      {hero.badge || hero.eyebrow}
                    </span>
                  </div>
                  <div
                    className={`relative border-t border-[var(--shop-border)] bg-[var(--shop-surface)] ${
                      mobile
                        ? "px-5 py-6"
                        : compactPreview
                          ? "-mt-12 mx-6 mb-6 rounded-[var(--shop-radius-lg)] border px-6 py-5 shadow-[0_20px_50px_-24px_rgba(15,23,42,0.28)]"
                          : "-mt-14 mx-7 mb-7 rounded-[var(--shop-radius-lg)] border px-8 py-7 shadow-[0_20px_50px_-24px_rgba(15,23,42,0.28)]"
                    }`}
                  >
                    <p
                      className="text-[10px] font-semibold uppercase tracking-[0.17em]"
                      style={{ color: "var(--shop-accent)" }}
                    >
                      {hero.eyebrow}
                    </p>
                    <h1
                      className={`max-w-[520px] text-balance font-semibold leading-[1.06] tracking-[-0.035em] ${
                        compactPreview ? "mt-1.5" : "mt-2.5"
                      } ${
                        mobile
                          ? "text-[27px]"
                          : compactPreview
                            ? "text-[30px]"
                            : "text-[40px]"
                      }`}
                      style={{ fontFamily: "var(--shop-font-display)" }}
                    >
                      {hero.headline}
                    </h1>
                    {!compactPreview && (
                      <p className="mt-3 max-w-[480px] text-pretty text-[13px] leading-relaxed text-[var(--shop-muted)]">
                        {hero.subheadline}
                      </p>
                    )}
                    <span
                      className={`inline-flex items-center rounded-[var(--shop-radius)] px-5 py-2.5 text-[12px] font-semibold shadow-sm ${
                        compactPreview ? "mt-3" : "mt-5"
                      }`}
                      style={{
                        background: "var(--shop-accent)",
                        color: "var(--shop-accent-fg)",
                      }}
                    >
                      {hero.cta_label}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {hero.layout_variant === "split_showcase" && (
              <div
                className={`mx-auto grid w-full max-w-[1240px] items-center ${
                  mobile
                    ? "grid-cols-1 gap-7 px-5 py-9"
                    : compactPreview
                      ? "grid-cols-12 gap-10 px-8 py-8"
                      : "grid-cols-12 gap-12 px-10 py-16"
                }`}
              >
                <div
                  className={`flex flex-col items-start ${
                    mobile ? "gap-3" : "col-span-6 gap-4"
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="text-[10px] font-semibold uppercase tracking-[0.17em]"
                      style={{ color: "var(--shop-accent)" }}
                    >
                      {hero.eyebrow}
                    </span>
                    {hero.badge && (
                      <span
                        className="rounded-full px-2.5 py-0.5 text-[10px] font-medium"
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
                    className={`text-balance font-semibold leading-[1.04] tracking-[-0.035em] ${
                      mobile
                        ? "text-[32px]"
                        : compactPreview
                          ? "text-[38px]"
                          : "text-[49px]"
                    }`}
                    style={{ fontFamily: "var(--shop-font-display)" }}
                  >
                    {hero.headline}
                  </h1>
                  <p
                    className={`max-w-[480px] text-pretty leading-relaxed text-[var(--shop-muted)] ${
                      mobile ? "text-[13px]" : "text-[14.5px]"
                    }`}
                  >
                    {hero.subheadline}
                  </p>
                  <span
                    className="mt-2 inline-flex items-center rounded-[var(--shop-radius)] px-5 py-2.5 text-[12px] font-semibold"
                    style={{
                      background: "var(--shop-accent)",
                      color: "var(--shop-accent-fg)",
                    }}
                  >
                    {hero.cta_label}
                  </span>
                </div>
                <div
                  className={`overflow-hidden ${
                    mobile
                      ? "aspect-[4/3]"
                      : compactPreview
                        ? "col-span-6 aspect-[16/10]"
                        : "col-span-6 aspect-[5/4]"
                  }`}
                  style={{
                    borderRadius: "var(--shop-radius-lg)",
                    background: "var(--shop-subtle)",
                  }}
                >
                  {hero.image_url ? (
                    <img
                      src={hero.image_url}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : null}
                </div>
              </div>
            )}
          </section>
        </EditableRegion>

        <EditableRegion
          id="catalog"
          editable={editable}
          selected={selectedSection === "catalog"}
          viewport={viewport}
          onSelect={onSelectSection}
          onAddBlock={onAddBlock}
        >
          <section
            className={`bg-[var(--shop-bg)] ${mobile ? "px-5 pb-10 pt-6" : "px-8 pb-20 pt-10"}`}
          >
            <div className="mx-auto w-full max-w-[1240px]">
              <div className="mb-5 flex items-end justify-between gap-4">
                <div>
                  <p
                    className="text-[10px] font-semibold uppercase tracking-[0.17em]"
                    style={{ color: "var(--shop-accent)" }}
                  >
                    Seleção da loja
                  </p>
                  <h2
                    className={`mt-1.5 font-semibold tracking-[-0.03em] ${mobile ? "text-[23px]" : "text-[30px]"}`}
                    style={{ fontFamily: "var(--shop-font-display)" }}
                  >
                    Produtos
                  </h2>
                </div>
                <span className="inline-flex items-center gap-1 pb-1 text-[11px] font-semibold text-[var(--shop-fg)]">
                  Ver todos
                  <MoveUpRight className="h-3 w-3" />
                </span>
              </div>

              <div
                className={`grid ${
                  mobile
                    ? "grid-cols-2 gap-x-3 gap-y-6"
                    : catalogColumns === 3
                      ? "grid-cols-3 gap-6"
                      : "grid-cols-4 gap-5"
                }`}
              >
                {catalogProducts.map((product) => (
                  <div key={product.id} className="group/product min-w-0">
                    <div
                      className={`relative overflow-hidden border border-[var(--shop-border)] ${
                        mobile ? "aspect-[4/4.6] p-3" : "aspect-[4/4.8] p-5"
                      }`}
                      style={{
                        borderRadius: "var(--shop-radius)",
                        background: "#F2F2EF",
                      }}
                    >
                      {product.badge && (
                        <span
                          className="absolute left-3 top-3 z-10 rounded-full px-2 py-0.5 text-[9px] font-semibold"
                          style={{
                            background: "var(--shop-surface)",
                            color: "var(--shop-fg)",
                          }}
                        >
                          {product.badge}
                        </span>
                      )}
                      <img
                        src={product.image}
                        alt={product.title}
                        loading="lazy"
                        className="h-full w-full object-contain transition-transform duration-500 group-hover/product:scale-[1.04]"
                      />
                    </div>
                    <div className="mt-3 flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div
                          className={`truncate font-medium tracking-[-0.01em] ${mobile ? "text-[12px]" : "text-[13px]"}`}
                        >
                          {product.title}
                        </div>
                        <div
                          className={`mt-1 font-semibold tabular-nums ${mobile ? "text-[11.5px]" : "text-[13px]"}`}
                        >
                          {product.price}
                        </div>
                      </div>
                      <span
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                        style={{
                          background: "var(--shop-accent-soft)",
                          color: "var(--shop-fg)",
                        }}
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </div>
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
            viewport={viewport}
            onSelect={onSelectSection}
            onAddBlock={onAddBlock}
          >
            <section className="border-y border-[var(--shop-border)] bg-[var(--shop-surface)]">
              <div
                className={`mx-auto grid w-full max-w-[1240px] items-center ${
                  mobile
                    ? "grid-cols-1 gap-7 px-5 py-10"
                    : "grid-cols-12 gap-14 px-10 py-16"
                }`}
              >
                <div
                  className={`overflow-hidden ${mobile ? "aspect-[4/3]" : "col-span-6 aspect-[5/4]"}`}
                  style={{
                    borderRadius: "var(--shop-radius-lg)",
                    background: "var(--shop-subtle)",
                  }}
                >
                  {editorial.image_url ? (
                    <img
                      src={editorial.image_url}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : null}
                </div>
                <div className={mobile ? "" : "col-span-6"}>
                  <p
                    className="text-[10px] font-semibold uppercase tracking-[0.17em]"
                    style={{ color: "var(--shop-accent)" }}
                  >
                    A nossa história
                  </p>
                  <h2
                    className={`mt-3 text-balance font-semibold leading-[1.1] tracking-[-0.03em] ${
                      mobile ? "text-[26px]" : "text-[35px]"
                    }`}
                    style={{ fontFamily: "var(--shop-font-display)" }}
                  >
                    {editorial.title}
                  </h2>
                  <p className="mt-4 text-pretty text-[13px] leading-[1.7] text-[var(--shop-muted)]">
                    {editorial.body}
                  </p>
                  <span className="mt-6 inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--shop-fg)]">
                    Conhecer a marca
                    <MoveUpRight className="h-3.5 w-3.5" />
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
          viewport={viewport}
          onSelect={onSelectSection}
          onAddBlock={onAddBlock}
        >
          <footer
            className={`border-t border-[var(--shop-border)] bg-[var(--shop-surface)] ${
              mobile ? "px-5 py-7" : "px-8 py-10"
            }`}
          >
            <div className="mx-auto flex w-full max-w-[1240px] flex-col gap-6">
              <div
                className={`flex ${mobile ? "flex-col gap-4" : "items-start justify-between gap-8"}`}
              >
                <div className="max-w-[300px]">
                  <div className="flex items-center gap-2">
                    <span
                      className="flex h-7 w-7 items-center justify-center text-[10px] font-semibold"
                      style={{
                        background: "var(--shop-accent)",
                        color: "var(--shop-accent-fg)",
                        borderRadius: "var(--shop-radius)",
                      }}
                    >
                      {brand.store_name.slice(0, 2).toUpperCase()}
                    </span>
                    <span
                      className="text-[15px] font-semibold tracking-[-0.02em]"
                      style={{ fontFamily: "var(--shop-font-display)" }}
                    >
                      {brand.store_name}
                    </span>
                  </div>
                  {brand.tagline && (
                    <p className="mt-2.5 text-[11.5px] leading-relaxed text-[var(--shop-muted)]">
                      {brand.tagline}
                    </p>
                  )}
                </div>
                {!mobile && (
                  <div className="flex flex-wrap items-center justify-end gap-x-7 gap-y-2">
                    {header.nav_links.map((link, idx) => (
                      <span
                        key={`${link.href}-${idx}`}
                        className="text-[12px] font-medium text-[var(--shop-muted)]"
                      >
                        {link.label}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--shop-border)] pt-4 text-[10.5px] text-[var(--shop-muted)]">
                <span>
                  © {new Date().getFullYear()} {footer.copyright_owner}. Todos os
                  direitos reservados.
                </span>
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
