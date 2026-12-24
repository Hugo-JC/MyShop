"use client"

import type {
  ElementStyle,
  SectionInstance,
  ThemeSettings,
} from "@lib/theme-engine/contracts"
import {
  clearElementStyle,
  elementAlignSelf,
  elementButtonStyle,
  elementTextStyle,
  getEditableElement,
  readCatalogContent,
  readEditorialContent,
  readElementText,
  setElementStyle,
  writeElementText,
  type EditableElementKey,
} from "@lib/theme-engine/elements"
import { buildThemeCssVars } from "@modules/theme-studio/lib/theme-presets"
import type { StudioCatalog } from "@modules/theme-studio/lib/types"
import {
  ArrowRight,
  Gem,
  Heart,
  ImageOff,
  Menu,
  MoveUpRight,
  Search,
  ShoppingBag,
  Store,
  UserRound,
} from "lucide-react"
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
} from "react"
import AlignmentGuides, {
  type GuideGeometry,
  type GuideRect,
} from "./alignment-guides"
import {
  EditableContext,
  EditableElement,
  EditableSection,
  type EditableContextValue,
} from "./editable"
import QuickToolbar from "./quick-toolbar"
import { SECTION_LABELS, type PreviewSection, type PreviewViewport } from "./types"

export type { PreviewSection, PreviewViewport } from "./types"

type StorefrontPreviewProps = {
  settings: ThemeSettings
  sections?: SectionInstance[]
  catalog?: StudioCatalog | null
  viewport?: PreviewViewport
  selectedSection?: PreviewSection | null
  selectedElement?: EditableElementKey | null
  alignmentAssistant?: boolean
  onSelectSection?: (section: PreviewSection) => void
  onSelectElement?: (key: EditableElementKey | null) => void
  onSettingsChange?: (next: ThemeSettings, coalesceKey?: string) => void
  onSectionsChange?: (next: SectionInstance[], coalesceKey?: string) => void
  /** Kept for backwards compatibility with older callers. */
  onAddBlock?: (section: PreviewSection) => void
  editable?: boolean
  displayMode?: "full" | "overview"
  className?: string
}

type ToolbarAnchor = {
  top: number
  left: number
}

type MeasuredState = {
  geometry: GuideGeometry
  anchor: ToolbarAnchor
}

const TOOLBAR_WIDTH = 372
const TOOLBAR_ESTIMATED_HEIGHT = 176
const VIEWPORT_PADDING = 8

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
  compact,
}: {
  settings: ThemeSettings
  compact: boolean
}) {
  const { brand, tokens } = settings
  const box = compact ? "h-8 w-8 text-[11px]" : "h-9 w-9 text-[12px]"

  if (brand.logo_url) {
    return (
      <img
        src={brand.logo_url}
        alt=""
        className={`${box} shrink-0 rounded-lg object-contain`}
      />
    )
  }

  return (
    <span
      className={`flex ${box} shrink-0 items-center justify-center rounded-[10px] font-semibold`}
      style={{
        background: tokens.fg_primary,
        color: tokens.bg_surface,
      }}
    >
      {brand.store_name.slice(0, 2).toUpperCase()}
    </span>
  )
}

export default function StorefrontPreview({
  settings,
  sections,
  catalog,
  viewport = "desktop",
  selectedSection = null,
  selectedElement = null,
  alignmentAssistant = false,
  onSelectSection,
  onSelectElement,
  onSettingsChange,
  onSectionsChange,
  editable = false,
  displayMode = "full",
  className = "",
}: StorefrontPreviewProps) {
  const { tokens, brand, announcement, header, hero, editorial } = settings
  const mobile = viewport === "mobile"
  const compactPreview = displayMode === "overview"
  const style = buildThemeCssVars(tokens) as CSSProperties

  const rootRef = useRef<HTMLDivElement>(null)
  const elementRefs = useRef(new Map<EditableElementKey, HTMLElement>())
  const selectedElementRef = useRef<EditableElementKey | null>(selectedElement)
  selectedElementRef.current = selectedElement
  const frameRef = useRef<number | null>(null)
  const [measured, setMeasured] = useState<MeasuredState | null>(null)

  const registerElementRef = useCallback(
    (key: EditableElementKey, node: HTMLElement | null) => {
      if (node) elementRefs.current.set(key, node)
      else elementRefs.current.delete(key)
      if (selectedElementRef.current === key && frameRef.current === null) {
        frameRef.current = window.requestAnimationFrame(() => {
          frameRef.current = null
          setMeasured((current) => {
            const next = measureSelection(rootRef.current, key)
            if (!next && !current) return current
            if (next && current && sameMeasurement(current, next)) return current
            return next
          })
        })
      }
    },
    []
  )

  const handleSelectElement = useCallback(
    (key: EditableElementKey | null) => {
      onSelectElement?.(key)
    },
    [onSelectElement]
  )

  const contextValue = useMemo<EditableContextValue>(
    () => ({
      editable,
      selectedSection,
      selectedElement,
      onSelectSection,
      onSelectElement: handleSelectElement,
      registerElementRef,
    }),
    [
      editable,
      handleSelectElement,
      registerElementRef,
      onSelectElement,
      onSelectSection,
      selectedElement,
      selectedSection,
    ]
  )

  useLayoutEffect(() => {
    if (!editable || !selectedElement) {
      setMeasured(null)
      return
    }
    const next = measureSelection(rootRef.current, selectedElement)
    setMeasured((current) => {
      if (!next && !current) return current
      if (next && current && sameMeasurement(current, next)) return current
      return next
    })
  }, [editable, selectedElement, settings, sections, viewport, alignmentAssistant])

  useEffect(() => {
    if (!editable || !selectedElement) return
    const root = rootRef.current
    if (!root || typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(() => {
      setMeasured(measureSelection(root, selectedElement))
    })
    observer.observe(root)
    return () => observer.disconnect()
  }, [editable, selectedElement])

  useEffect(
    () => () => {
      if (frameRef.current !== null) window.cancelAnimationFrame(frameRef.current)
    },
    []
  )

  const handleRootClick = (event: MouseEvent<HTMLDivElement>) => {
    if (!editable) return
    if (event.target === event.currentTarget) {
      onSelectElement?.(null)
    }
  }

  const editableElement = selectedElement ? getEditableElement(selectedElement) : null
  const editableText = editableElement
    ? readElementText(settings, sections, editableElement.key)
    : ""
  const editableStyle: ElementStyle = selectedElement
    ? settings.elements?.[selectedElement] ?? {}
    : {}

  const palette = useMemo(
    () =>
      Array.from(
        new Set([
          tokens.fg_primary,
          tokens.fg_muted,
          tokens.accent_primary,
          tokens.accent_hover,
          tokens.accent_foreground,
          tokens.accent_soft,
          tokens.bg_subtle,
          tokens.bg_surface,
          tokens.bg_canvas,
          tokens.announcement_bg,
        ])
      ).slice(0, 9),
    [tokens]
  )

  const applyElementStyle = (
    key: EditableElementKey,
    patch: Partial<ElementStyle>,
    field: string
  ) => {
    if (!onSettingsChange) return
    onSettingsChange(
      setElementStyle(settings, key, patch),
      `element.${key}.${field}`
    )
  }

  const resetElementStyle = (key: EditableElementKey) => {
    if (!onSettingsChange) return
    onSettingsChange(clearElementStyle(settings, key), `element.${key}.reset`)
  }

  const changeElementText = (key: EditableElementKey, value: string) => {
    const result = writeElementText(settings, sections, key, value)
    if (result.settings !== settings) {
      onSettingsChange?.(result.settings, `element.${key}.text`)
    }
    if (sections && result.sections !== sections) {
      onSectionsChange?.(result.sections, `element.${key}.text`)
    }
  }

  const showEditorial = isSectionEnabled(sections, "brand_story")
  const catalogContent = readCatalogContent(sections)
  const editorialContent = readEditorialContent(sections)
  const products = catalog?.products ?? []
  const visibleProducts = products.slice(0, catalogContent.maxProducts)
  const generatedCollections = catalog?.collections ?? []
  const heroImage = hero.image_url

  const elementStyles = settings.elements

  return (
    <EditableContext.Provider value={contextValue}>
      <div
        ref={rootRef}
        className={`shop-preview ${mobile ? "is-mobile" : "is-desktop"} ${className}`}
        style={style}
        data-testid="storefront-preview"
        data-viewport={viewport}
        onClick={handleRootClick}
      >
        <div
          className="min-h-full bg-[var(--shop-bg)] text-[var(--shop-fg)] antialiased"
          style={{ fontFamily: "var(--shop-font-body)" }}
        >
          {announcement.enabled && (
            <EditableSection
              id="announcement"
              label={SECTION_LABELS.announcement}
            >
              <div
                className={`flex items-center justify-center gap-2 bg-[var(--shop-announcement-bg)] px-4 text-[var(--shop-announcement-fg)] ${
                  mobile
                    ? "min-h-9 py-2 text-[10.5px]"
                    : "min-h-[38px] py-2 text-[11px]"
                } font-medium`}
              >
                {announcement.badge ? (
                  <EditableElement
                    element="announcement.badge"
                    label="Selo da barra"
                    className="shrink-0 rounded-md px-2 py-0.5 text-[10px] font-semibold"
                    style={{
                      backgroundColor: "var(--shop-announcement-badge-bg)",
                      color: "var(--shop-announcement-badge-fg)",
                      ...elementButtonStyle(elementStyles, "announcement.badge"),
                    }}
                  >
                    {announcement.badge}
                  </EditableElement>
                ) : (
                  <Gem className="h-3.5 w-3.5 shrink-0 opacity-85" />
                )}
                <EditableElement
                  element="announcement.text"
                  label="Mensagem da barra"
                  className="min-w-0 truncate"
                  style={elementTextStyle(elementStyles, "announcement.text")}
                >
                  {announcement.text}
                </EditableElement>
                <MoveUpRight className="h-3.5 w-3.5 shrink-0 opacity-75" />
              </div>
            </EditableSection>
          )}

          <EditableSection id="header" label={SECTION_LABELS.header}>
            <header className="relative z-10 border-b border-[var(--shop-border)] bg-[var(--shop-surface)]">
              <div
                className={`shop-container flex items-center justify-between gap-4 ${
                  mobile ? "h-[60px]" : "h-[68px]"
                }`}
              >
                <div className="flex min-w-0 flex-1 basis-0 items-center gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-[var(--shop-fg)]">
                    <Menu className="h-[19px] w-[19px]" strokeWidth={1.9} />
                  </span>
                  <div className="flex min-w-0 items-center gap-2.5">
                    <StoreMark settings={settings} compact={mobile} />
                    <EditableElement
                      element="header.brand"
                      label="Nome da loja"
                      className={`truncate font-semibold leading-none tracking-[-0.025em] ${
                        mobile ? "text-[17px]" : "text-[20px]"
                      }`}
                      style={{
                        fontFamily: "var(--shop-font-display)",
                        ...elementTextStyle(elementStyles, "header.brand"),
                      }}
                    >
                      {brand.store_name}
                    </EditableElement>
                  </div>
                </div>

                <nav
                  aria-label="Navegação da loja"
                  className="shop-nav min-w-0 items-center justify-center gap-7"
                >
                  {header.nav_links.slice(0, 5).map((link, idx) => (
                    <span
                      key={`${link.label}-${idx}`}
                      className="group/nav relative inline-flex h-8 shrink-0 items-center whitespace-nowrap text-[13px] font-medium text-[var(--shop-muted)] transition-colors hover:text-[var(--shop-fg)]"
                    >
                      {link.label}
                      <span className="absolute inset-x-0 bottom-0 h-[1.5px] origin-left scale-x-0 bg-[var(--shop-fg)] transition-transform duration-200 ease-out group-hover/nav:scale-x-100" />
                    </span>
                  ))}
                </nav>

                <div className="flex flex-1 basis-0 items-center justify-end gap-2 text-[var(--shop-fg)]">
                  {header.show_search && (
                    <span className="flex h-9 w-9 items-center justify-center rounded-full">
                      <Search className="h-[17px] w-[17px]" strokeWidth={1.85} />
                    </span>
                  )}
                  <span className="shop-util flex h-9 w-9 items-center justify-center rounded-full">
                    <Heart className="h-[17px] w-[17px]" strokeWidth={1.85} />
                  </span>
                  <span className="shop-util hidden h-9 items-center gap-1.5 px-1.5 text-[13px] font-medium small:flex">
                    <UserRound
                      className="h-[18px] w-[18px]"
                      strokeWidth={1.85}
                    />
                    <span>Conta</span>
                  </span>
                  <span className="relative flex h-9 w-9 items-center justify-center rounded-full">
                    <ShoppingBag
                      className="h-[17px] w-[17px]"
                      strokeWidth={1.85}
                    />
                  </span>
                </div>
              </div>
            </header>
          </EditableSection>

          <EditableSection id="hero" label={SECTION_LABELS.hero}>
            <section className="relative overflow-hidden bg-[var(--shop-bg)]">
              {hero.layout_variant === "ribbon_card" && (
                <div className="shop-container pt-2 pb-4">
                  <div
                    className="relative flex min-h-[400px] items-center justify-center overflow-hidden sm:min-h-[460px]"
                    style={{ borderRadius: "24px" }}
                  >
                    {heroImage ? (
                      <img
                        src={heroImage}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="absolute inset-0 h-full w-full object-cover object-center"
                      />
                    ) : (
                      <div
                        className="absolute inset-0"
                        style={{ background: "var(--shop-accent-soft)" }}
                      />
                    )}
                    <div className="relative z-10 mx-auto flex max-w-xl flex-col items-center gap-5 px-6 py-12 text-center">
                      {hero.badge && (
                        <span className="rounded-lg bg-white/90 px-3 py-1 text-xs font-medium text-[var(--shop-accent)] shadow-sm">
                          {hero.badge}
                        </span>
                      )}
                      <EditableElement
                        element="hero.headline"
                        label="Título principal"
                        as="h1"
                        className="shop-hero-title font-bold text-[var(--shop-accent)] text-balance"
                        style={{
                          ...elementTextStyle(elementStyles, "hero.headline"),
                          alignSelf: elementAlignSelf(
                            elementStyles,
                            "hero.headline"
                          ),
                        }}
                      >
                        {hero.headline}
                      </EditableElement>
                      {!compactPreview && (
                        <EditableElement
                          element="hero.subheadline"
                          label="Descrição"
                          as="p"
                          className="shop-lead max-w-md text-[var(--shop-muted)]"
                          style={{
                            ...elementTextStyle(
                              elementStyles,
                              "hero.subheadline"
                            ),
                            alignSelf: elementAlignSelf(
                              elementStyles,
                              "hero.subheadline"
                            ),
                          }}
                        >
                          {hero.subheadline}
                        </EditableElement>
                      )}
                      <EditableElement
                        element="hero.cta"
                        label="Botão principal"
                        className="shop-btn mt-1 inline-flex items-center justify-center px-7 py-2.5 text-[13px] font-semibold shadow-sm"
                        style={{
                          backgroundColor: "var(--shop-accent)",
                          color: "var(--shop-accent-fg)",
                          borderRadius: "var(--shop-button-radius, 9999px)",
                          ...elementButtonStyle(elementStyles, "hero.cta"),
                          alignSelf: elementAlignSelf(elementStyles, "hero.cta"),
                        }}
                      >
                        {hero.cta_label}
                      </EditableElement>
                    </div>
                  </div>
                </div>
              )}

              {hero.layout_variant === "split_showcase" && (
                <div className="shop-container shop-hero-split shop-section-y border-b border-[var(--shop-border)]">
                  <div className="flex max-w-xl flex-col items-start gap-5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <EditableElement
                        element="hero.eyebrow"
                        label="Sobretítulo"
                        className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--shop-accent)]"
                        style={{
                          ...elementTextStyle(elementStyles, "hero.eyebrow"),
                          alignSelf: elementAlignSelf(
                            elementStyles,
                            "hero.eyebrow"
                          ),
                        }}
                      >
                        {hero.eyebrow}
                      </EditableElement>
                      {hero.badge && (
                        <span className="rounded-lg bg-[var(--shop-accent-soft)] px-2.5 py-0.5 text-xs font-medium text-[var(--shop-fg)]">
                          {hero.badge}
                        </span>
                      )}
                    </div>
                    <EditableElement
                      element="hero.headline"
                      label="Título principal"
                      as="h1"
                      className="shop-hero-title font-semibold text-[var(--shop-fg)] text-balance"
                      style={{
                        ...elementTextStyle(elementStyles, "hero.headline"),
                        alignSelf: elementAlignSelf(
                          elementStyles,
                          "hero.headline"
                        ),
                      }}
                    >
                      {hero.headline}
                    </EditableElement>
                    <EditableElement
                      element="hero.subheadline"
                      label="Descrição"
                      as="p"
                      className="shop-lead max-w-md text-[var(--shop-muted)]"
                      style={{
                        ...elementTextStyle(elementStyles, "hero.subheadline"),
                        alignSelf: elementAlignSelf(
                          elementStyles,
                          "hero.subheadline"
                        ),
                      }}
                    >
                      {hero.subheadline}
                    </EditableElement>
                    <div className="flex flex-wrap items-center gap-4 pt-2">
                      <EditableElement
                        element="hero.cta"
                        label="Botão principal"
                        className="shop-btn inline-flex items-center justify-center px-6 py-3 text-[14px] font-semibold shadow-sm"
                        style={{
                          backgroundColor: "var(--shop-accent)",
                          color: "var(--shop-accent-fg)",
                          borderRadius:
                            "var(--shop-button-radius, var(--shop-radius))",
                          ...elementButtonStyle(elementStyles, "hero.cta"),
                          alignSelf: elementAlignSelf(elementStyles, "hero.cta"),
                        }}
                      >
                        {hero.cta_label}
                      </EditableElement>
                      <span className="text-sm font-medium text-[var(--shop-fg)] underline underline-offset-4">
                        Ver novidades
                      </span>
                    </div>
                  </div>

                  <div
                    className="relative aspect-[16/10] overflow-hidden border border-[var(--shop-border)] bg-[var(--shop-surface)]"
                    style={{ borderRadius: "var(--shop-radius)" }}
                  >
                    {heroImage ? (
                      <img
                        src={heroImage}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover object-center"
                      />
                    ) : (
                      <div
                        className="h-full w-full"
                        style={{ background: "var(--shop-accent-soft)" }}
                      />
                    )}
                  </div>
                </div>
              )}

              {hero.layout_variant === "full_bleed" && (
                <div className="shop-container pt-4 sm:pt-5 pb-2">
                  <div className="relative flex min-h-[340px] items-center overflow-hidden rounded-[28px] bg-[#09090B] text-white shadow-[0_24px_60px_-24px_rgba(9,9,11,0.38)] sm:min-h-[390px]">
                    {heroImage ? (
                      <img
                        src={heroImage}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="absolute inset-0 h-full w-full object-cover object-right md:object-center"
                      />
                    ) : (
                      <div
                        className="absolute inset-0"
                        style={{ background: "var(--shop-accent-soft)" }}
                      />
                    )}
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-b from-[#09090B]/90 via-[#09090B]/80 to-[#09090B]/60 sm:bg-gradient-to-r sm:from-[#09090B] sm:via-[#09090B]/75 sm:to-[#09090B]/15"
                    />
                    <div className="relative z-10 w-full px-7 py-12 sm:px-12 sm:py-14">
                      <div className="flex max-w-xl flex-col items-start gap-4">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <EditableElement
                            element="hero.eyebrow"
                            label="Sobretítulo"
                            className="text-[11px] font-medium uppercase tracking-[0.2em] text-zinc-400"
                            style={{
                              ...elementTextStyle(
                                elementStyles,
                                "hero.eyebrow"
                              ),
                              alignSelf: elementAlignSelf(
                                elementStyles,
                                "hero.eyebrow"
                              ),
                            }}
                          >
                            {hero.eyebrow}
                          </EditableElement>
                          {hero.badge && (
                            <span
                              className="rounded-lg px-2.5 py-0.5 text-[11px] font-medium backdrop-blur-sm"
                              style={{
                                backgroundColor: "var(--shop-hero-dark-badge-bg, rgba(255,255,255,0.14))",
                                color: "var(--shop-hero-dark-badge-fg, #FFFFFF)",
                                border:
                                  "1px solid var(--shop-hero-dark-badge-border, rgba(255,255,255,0.26))",
                              }}
                            >
                              {hero.badge}
                            </span>
                          )}
                        </div>
                        <EditableElement
                          element="hero.headline"
                          label="Título principal"
                          as="h1"
                          className="shop-hero-title font-semibold text-white text-balance"
                          style={{
                            ...elementTextStyle(
                              elementStyles,
                              "hero.headline"
                            ),
                            alignSelf: elementAlignSelf(
                              elementStyles,
                              "hero.headline"
                            ),
                          }}
                        >
                          {hero.headline}
                        </EditableElement>
                        {!compactPreview && (
                          <EditableElement
                            element="hero.subheadline"
                            label="Descrição"
                            as="p"
                            className="shop-lead max-w-md text-zinc-300"
                            style={{
                              ...elementTextStyle(
                                elementStyles,
                                "hero.subheadline"
                              ),
                              alignSelf: elementAlignSelf(
                                elementStyles,
                                "hero.subheadline"
                              ),
                            }}
                          >
                            {hero.subheadline}
                          </EditableElement>
                        )}
                        <div className="flex flex-wrap items-center gap-4 pt-2">
                          <EditableElement
                            element="hero.cta"
                            label="Botão principal"
                            className="shop-btn inline-flex items-center gap-2 bg-white px-6 py-3 text-[14px] font-semibold text-[#09090B] shadow-sm transition-[background-color,transform] duration-200 hover:bg-zinc-100 active:scale-[0.98]"
                            style={{
                              borderRadius: "var(--shop-button-radius, 9999px)",
                              ...elementButtonStyle(elementStyles, "hero.cta"),
                              alignSelf: elementAlignSelf(
                                elementStyles,
                                "hero.cta"
                              ),
                            }}
                          >
                            <span>{hero.cta_label}</span>
                            <ArrowRight className="h-4 w-4" />
                          </EditableElement>
                          <span className="inline-flex items-center px-2 py-2 text-sm font-medium text-zinc-300 underline-offset-4 hover:text-white hover:underline">
                            Ver destaques
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </section>
          </EditableSection>

          <EditableSection id="catalog" label={SECTION_LABELS.catalog}>
            <section style={{ paddingBlock: "var(--shop-section-y)" }}>
              <div className="shop-container">
                <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                  <div className="flex flex-col gap-1.5">
                    {(catalogContent.eyebrow || editable) && (
                      <EditableElement
                        element="catalog.eyebrow"
                        label="Sobretítulo da coleção"
                        className={`text-xs font-medium text-[var(--shop-muted)] ${
                          catalogContent.eyebrow ? "" : "opacity-50"
                        }`}
                        style={elementTextStyle(
                          elementStyles,
                          "catalog.eyebrow"
                        )}
                      >
                        {catalogContent.eyebrow || "Adicionar sobretítulo"}
                      </EditableElement>
                    )}
                    <EditableElement
                      element="catalog.title"
                      label="Título da coleção"
                      as="h2"
                      className="shop-section-title font-semibold text-[var(--shop-fg)]"
                      style={{
                        fontFamily: "var(--shop-font-display)",
                        ...elementTextStyle(elementStyles, "catalog.title"),
                      }}
                    >
                      {catalogContent.title}
                    </EditableElement>
                    {(catalogContent.subtitle || editable) && (
                      <EditableElement
                        element="catalog.subtitle"
                        label="Descrição da coleção"
                        as="p"
                        className={`shop-lead max-w-md text-[var(--shop-muted)] ${
                          catalogContent.subtitle ? "" : "opacity-50"
                        }`}
                        style={elementTextStyle(
                          elementStyles,
                          "catalog.subtitle"
                        )}
                      >
                        {catalogContent.subtitle ||
                          "Adicionar descrição da coleção"}
                      </EditableElement>
                    )}
                    {generatedCollections.length > 0 && (
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs text-[var(--shop-muted)]">
                        {generatedCollections.slice(0, 3).map((collection, idx, arr) => (
                          <span
                            key={collection.id}
                            className="inline-flex items-center gap-4"
                          >
                            <span className="whitespace-nowrap">
                              {collection.title}
                            </span>
                            {idx < arr.length - 1 && (
                              <span
                                aria-hidden="true"
                                className="text-[var(--shop-border)]"
                              >
                                /
                              </span>
                            )}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <EditableElement
                    element="catalog.cta"
                    label="Link ver tudo"
                    className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-full border border-[var(--shop-border)] px-4 py-1.5 text-[12.5px] font-medium text-[var(--shop-fg)] sm:self-auto"
                    style={elementTextStyle(elementStyles, "catalog.cta")}
                  >
                    {catalogContent.ctaLabel}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </EditableElement>
                </div>

                {!catalog ? (
                  <div
                    className="shop-product-grid"
                    data-columns={catalogContent.columns}
                    aria-hidden="true"
                  >
                    {Array.from({ length: catalogContent.maxProducts }).map(
                      (_, idx) => (
                        <div
                          key={idx}
                          className="flex flex-col gap-3 rounded-[26px] border border-black/[0.06] bg-[var(--shop-surface)] p-3 sm:p-3.5"
                        >
                          <div className="aspect-[4/5] w-full rounded-[var(--shop-radius)] bg-[var(--shop-subtle)]" />
                          <div className="h-3 w-2/5 rounded-full bg-[var(--shop-subtle)]" />
                          <div className="h-3.5 w-4/5 rounded-full bg-[var(--shop-subtle)]" />
                          <div className="h-3 w-1/4 rounded-full bg-[var(--shop-subtle)]" />
                        </div>
                      )
                    )}
                  </div>
                ) : visibleProducts.length === 0 ? (
                  <div className="flex flex-col items-center justify-center gap-2 rounded-[26px] border border-dashed border-[var(--shop-border)] bg-[var(--shop-surface)] px-6 py-14 text-center">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--shop-subtle)] text-[var(--shop-muted)]">
                      <Store className="h-5 w-5" />
                    </span>
                    <p className="text-[14px] font-semibold text-[var(--shop-fg)]">
                      Ainda sem produtos publicados
                    </p>
                    <p className="max-w-sm text-[12.5px] leading-relaxed text-[var(--shop-muted)]">
                      {catalog.failed
                        ? "Não foi possível carregar o catálogo real desta loja."
                        : "Assim que publicar produtos nesta loja, eles aparecem aqui exatamente como os clientes os veem."}
                    </p>
                  </div>
                ) : (
                  <div
                    className="shop-product-grid"
                    data-columns={catalogContent.columns}
                  >
                    {visibleProducts.map((product) => (
                      <article
                        key={product.id}
                        className="group/card flex h-full flex-col justify-between rounded-[26px] border border-black/[0.06] bg-[var(--shop-surface)] p-3 transition-[transform,box-shadow,border-color] duration-500 ease-out hover:-translate-y-1.5 hover:border-black/[0.12] hover:shadow-[0_24px_48px_-20px_rgba(9,9,11,0.16)] sm:p-3.5"
                      >
                        <div className="relative">
                          <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[var(--shop-radius)] bg-[var(--shop-subtle)] transition-colors duration-500 group-hover/card:bg-[#ececee]">
                            {product.image ? (
                              <img
                                src={product.image}
                                alt={product.title}
                                loading="lazy"
                                decoding="async"
                                className="absolute inset-0 h-full w-full object-contain p-4 transition-transform duration-500 ease-out group-hover/card:scale-[1.06] sm:p-5"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-[var(--shop-muted)]">
                                <ImageOff className="h-6 w-6" />
                              </div>
                            )}
                          </div>
                          <span className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-[var(--shop-fg)] shadow-[0_4px_12px_-4px_rgba(9,9,11,0.25)]">
                            <Heart className="h-4 w-4" strokeWidth={1.8} />
                          </span>
                        </div>

                        <div className="flex flex-col gap-1.5 px-1.5 pb-1 pt-4">
                          <div className="flex min-w-0 flex-col">
                            <span className="block truncate text-[11px] font-medium uppercase leading-tight tracking-[0.08em] text-[var(--shop-muted)]">
                              {product.eyebrow || "Catálogo"}
                            </span>
                            <span className="mt-0.5 block truncate text-[15px] font-semibold leading-snug tracking-[-0.015em] text-[var(--shop-fg)] sm:text-base">
                              {product.title}
                            </span>
                          </div>

                          <div className="flex min-h-[40px] items-center justify-between gap-3">
                            <div className="flex min-w-0 items-baseline gap-2 tabular-nums">
                              {product.originalPrice && (
                                <span className="text-xs line-through text-[var(--shop-muted)]">
                                  {product.originalPrice}
                                </span>
                              )}
                              {product.price && (
                                <span
                                  className="text-sm font-medium"
                                  style={{
                                    color: product.isSale
                                      ? "var(--shop-accent)"
                                      : "var(--shop-fg)",
                                  }}
                                >
                                  {product.price}
                                </span>
                              )}
                            </div>
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-black/[0.06] bg-[var(--shop-surface)] text-[var(--shop-fg)]">
                              <ShoppingBag
                                className="h-3.5 w-3.5"
                                strokeWidth={1.9}
                              />
                            </span>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </EditableSection>

          {showEditorial && (
            <EditableSection id="editorial" label={SECTION_LABELS.editorial}>
              <section
                className="bg-[var(--shop-bg)]"
                style={{ paddingBlock: "var(--shop-section-y)" }}
              >
                <div className="shop-container">
                  <div className="shop-editorial-grid rounded-[28px] border border-black/[0.04] bg-[var(--shop-subtle)] p-6 sm:p-8 small:p-10">
                    <div className="group/story relative aspect-[4/3] overflow-hidden rounded-[20px] bg-black">
                      {editorial.image_url ? (
                        <img
                          src={editorial.image_url}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover object-center transition-transform duration-700 ease-out group-hover/story:scale-[1.03]"
                        />
                      ) : (
                        <div
                          className="h-full w-full"
                          style={{ background: "var(--shop-accent-soft)" }}
                        />
                      )}
                    </div>

                    <div className="flex max-w-xl flex-col gap-4">
                      <EditableElement
                        element="editorial.eyebrow"
                        label="Sobretítulo da história"
                        className="text-xs font-medium uppercase tracking-[0.16em] text-[var(--shop-muted)]"
                        style={elementTextStyle(
                          elementStyles,
                          "editorial.eyebrow"
                        )}
                      >
                        {editorialContent.eyebrow ||
                          `Sobre ${brand.store_name}`}
                      </EditableElement>
                      <EditableElement
                        element="editorial.title"
                        label="Título da história"
                        as="h2"
                        className="shop-editorial-title font-semibold text-[var(--shop-fg)] text-balance"
                        style={{
                          fontFamily: "var(--shop-font-display)",
                          ...elementTextStyle(
                            elementStyles,
                            "editorial.title"
                          ),
                          alignSelf: elementAlignSelf(
                            elementStyles,
                            "editorial.title"
                          ),
                        }}
                      >
                        {editorial.title}
                      </EditableElement>
                      <EditableElement
                        element="editorial.body"
                        label="Texto da história"
                        as="p"
                        className="shop-lead text-[var(--shop-muted)]"
                        style={{
                          ...elementTextStyle(elementStyles, "editorial.body"),
                          alignSelf: elementAlignSelf(
                            elementStyles,
                            "editorial.body"
                          ),
                        }}
                      >
                        {editorial.body}
                      </EditableElement>
                      <div className="pt-2">
                        <EditableElement
                          element="editorial.cta"
                          label="Botão da história"
                          className="shop-btn inline-flex items-center gap-2 px-5 py-2.5 text-[14px] font-medium shadow-sm transition-[background-color,transform] duration-200 hover:brightness-95 active:scale-[0.98]"
                          style={{
                            backgroundColor: "var(--shop-accent)",
                            color: "var(--shop-accent-fg)",
                            borderRadius: "var(--shop-button-radius, 9999px)",
                            ...elementButtonStyle(elementStyles, "editorial.cta"),
                          }}
                        >
                          <span>{editorialContent.ctaLabel}</span>
                          <ArrowRight className="h-4 w-4" />
                        </EditableElement>
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            </EditableSection>
          )}

          <EditableSection id="footer" label={SECTION_LABELS.footer}>
            <footer className="mt-auto w-full border-t border-[var(--shop-border)] bg-[var(--shop-surface)] text-[var(--shop-muted)]">
              <div className="shop-container flex w-full flex-col">
                <div className="shop-footer-grid py-14">
                  <div className="flex max-w-xs flex-col gap-3">
                    <div className="flex items-center gap-2.5">
                      <StoreMark settings={settings} compact />
                      <span
                        className="truncate text-[17px] font-semibold tracking-[-0.025em] text-[var(--shop-fg)]"
                        style={{
                          fontFamily: "var(--shop-font-display)",
                          ...elementTextStyle(elementStyles, "header.brand"),
                        }}
                      >
                        {brand.store_name}
                      </span>
                    </div>
                    {(brand.tagline || editable) && (
                      <EditableElement
                        element="footer.tagline"
                        label="Descrição do rodapé"
                        as="p"
                        className={`text-xs leading-relaxed text-[var(--shop-muted)] ${
                          brand.tagline ? "" : "opacity-50"
                        }`}
                        style={elementTextStyle(
                          elementStyles,
                          "footer.tagline"
                        )}
                      >
                        {brand.tagline || "Adicionar descrição da loja"}
                      </EditableElement>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
                    <FooterColumn title="Coleções">
                      {(generatedCollections.length > 0
                        ? generatedCollections.slice(0, 3)
                        : [{ id: "all", title: "Todo o catálogo", handle: "" }]
                      ).map((collection) => (
                        <li key={collection.id}>{collection.title}</li>
                      ))}
                    </FooterColumn>
                    <FooterColumn title="Categorias">
                      <li>Favoritos</li>
                      <li>Conta</li>
                      <li>Carrinho</li>
                    </FooterColumn>
                    <FooterColumn title="Políticas & Studio">
                      <li>Envios</li>
                      <li>Devoluções</li>
                      <li>Privacidade</li>
                      <li>Termos</li>
                      <li className="font-semibold">Estúdio de Temas</li>
                    </FooterColumn>
                  </div>
                </div>

                <div className="shop-footer-bar flex w-full flex-col items-center justify-between gap-3 border-t border-[var(--shop-border)]/70 py-6 text-xs small:flex-row">
                  <EditableElement
                    element="footer.copyright"
                    label="Direitos de autor"
                    as="span"
                    className="text-xs text-[var(--shop-muted)]"
                    style={elementTextStyle(
                      elementStyles,
                      "footer.copyright"
                    )}
                  >
                    © {new Date().getFullYear()} {settings.footer.copyright_owner}.
                    Todos os direitos reservados.
                  </EditableElement>
                  <span className="text-xs text-[var(--shop-muted)]">
                    Powered by{" "}
                    <span className="font-semibold text-[var(--shop-fg)]">
                      Mindshop
                    </span>
                  </span>
                </div>
              </div>
            </footer>
          </EditableSection>
        </div>

        {alignmentAssistant && measured && (
          <AlignmentGuides
            geometry={{
              element: measured.geometry.element,
              section: measured.geometry.section,
            }}
          />
        )}

        {editable && editableElement && measured && (
          <QuickToolbar
            element={editableElement}
            text={editableText}
            style={editableStyle}
            palette={palette}
            anchor={measured.anchor}
            onStyleChange={(patch, field) =>
              applyElementStyle(editableElement.key, patch, field)
            }
            onReset={() => resetElementStyle(editableElement.key)}
            onTextChange={(value) => changeElementText(editableElement.key, value)}
            onClose={() => onSelectElement?.(null)}
          />
        )}
      </div>
    </EditableContext.Provider>
  )
}

function FooterColumn({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-y-3">
      <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--shop-muted)]">
        {title}
      </span>
      <ul className="grid grid-cols-1 gap-2.5 text-xs text-[var(--shop-fg)]">
        {children}
      </ul>
    </div>
  )
}

function sameRect(a: GuideRect, b: GuideRect): boolean {
  return (
    Math.abs(a.top - b.top) < 0.5 &&
    Math.abs(a.left - b.left) < 0.5 &&
    Math.abs(a.width - b.width) < 0.5 &&
    Math.abs(a.height - b.height) < 0.5
  )
}

function sameMeasurement(a: MeasuredState, b: MeasuredState): boolean {
  return (
    sameRect(a.geometry.element, b.geometry.element) &&
    sameRect(a.geometry.section, b.geometry.section) &&
    Math.abs(a.anchor.top - b.anchor.top) < 0.5 &&
    Math.abs(a.anchor.left - b.anchor.left) < 0.5
  )
}

function measureSelection(
  root: HTMLDivElement | null,
  key: EditableElementKey
): MeasuredState | null {
  if (!root) return null
  const node = root.querySelector<HTMLElement>(
    `[data-editable-element="${key}"]`
  )
  if (!node) return null
  const rootRect = root.getBoundingClientRect()
  const nodeRect = node.getBoundingClientRect()
  if (nodeRect.width === 0 && nodeRect.height === 0) return null
  const sectionEl = node.closest<HTMLElement>("[data-section]")
  const sectionRect = (sectionEl ?? root).getBoundingClientRect()

  const element: GuideRect = {
    top: nodeRect.top - rootRect.top,
    left: nodeRect.left - rootRect.left,
    width: nodeRect.width,
    height: nodeRect.height,
  }
  const section: GuideRect = {
    top: sectionRect.top - rootRect.top,
    left: sectionRect.left - rootRect.left,
    width: sectionRect.width,
    height: sectionRect.height,
  }

  const rootWidth = rootRect.width
  let left =
    element.left + element.width / 2 - TOOLBAR_WIDTH / 2
  left = Math.max(
    VIEWPORT_PADDING,
    Math.min(left, Math.max(VIEWPORT_PADDING, rootWidth - TOOLBAR_WIDTH - VIEWPORT_PADDING))
  )
  const rootScrollHeight = root.scrollHeight
  let top = element.top + element.height + 12
  if (top + TOOLBAR_ESTIMATED_HEIGHT > rootScrollHeight) {
    top = Math.max(8, element.top - TOOLBAR_ESTIMATED_HEIGHT - 8)
  }

  return { geometry: { element, section }, anchor: { top, left } }
}
