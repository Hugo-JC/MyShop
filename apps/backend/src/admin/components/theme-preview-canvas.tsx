/**
 * Live, editable mirror of the MyShop storefront home page.
 *
 * Markup, spacing and type scale follow the real storefront components
 * (announcement bar, header, Hero variants, featured products, brand story,
 * footer — see apps/storefront/src/modules/theme-studio/components/
 * storefront-preview), and products come from the store's real catalogue,
 * so the editor shows what visitors actually see.
 *
 * Editing model (Wix/Shopify-like):
 * - hover glides one highlight box between sections and elements;
 * - click a section to open its settings, click a text/button to select it;
 * - a quick-edit bar opens under the selected element (text, font, size,
 *   weight, style, alignment, colour); double-click jumps to text editing;
 * - the alignment assistant draws section guides and snaps when aligned.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ElementType,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react"
import { resolveBundledAdminAssetUrl } from "../lib/bundled-theme-assets"
import type { ThemeSettingsShape } from "../lib/design-tokens"
import type { AdminThemeSection } from "../lib/theme-editor-helpers"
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
  type ElementStyle,
} from "../lib/theme-elements"
import {
  ArrowRight,
  ArrowUpRight,
  Gem,
  Heart,
  ImageOff,
  Menu,
  Search,
  ShoppingBag,
  Store,
  UserRound,
} from "./icons"
import { QuickToolbar } from "./theme-editor/quick-toolbar"

export type CustomizerFocusSection =
  | "all"
  | "announcement"
  | "header"
  | "hero"
  | "catalog"
  | "editorial"
  | "footer"

export type CustomizerViewport = "desktop" | "tablet" | "mobile"

type SectionId = Exclude<CustomizerFocusSection, "all">

export type PreviewProduct = {
  id: string
  title: string
  eyebrow: string
  image: string | null
  price: string
  originalPrice?: string | null
  isSale?: boolean
}

export type PreviewCatalog = {
  products: PreviewProduct[]
  collections: string[]
  loading: boolean
  failed: boolean
}

type ThemePreviewCanvasProps = {
  settings: ThemeSettingsShape
  sections?: AdminThemeSection[]
  focusSection: CustomizerFocusSection
  viewport: CustomizerViewport
  inspectorEnabled?: boolean
  onSelectSection?: (section: SectionId) => void
  selectedElement?: EditableElementKey | null
  onSelectElement?: (key: EditableElementKey | null) => void
  onSettingsChange?: (next: ThemeSettingsShape) => void
  onSectionsChange?: (next: AdminThemeSection[]) => void
  onEditBoth?: (next: { settings: ThemeSettingsShape; sections: AdminThemeSection[] }) => void
  catalog?: PreviewCatalog | null
  alignmentAssistant?: boolean
}

export const SECTION_LABELS: Record<SectionId, string> = {
  announcement: "Barra de anúncios",
  header: "Cabeçalho",
  hero: "Hero",
  catalog: "Produtos em destaque",
  editorial: "História da marca",
  footer: "Rodapé",
}

const ELEMENT_SECTION: Record<string, SectionId> = {
  announcement: "announcement",
  header: "header",
  hero: "hero",
  catalog: "catalog",
  editorial: "editorial",
  footer: "footer",
}

/* -------------------------------------------------------------------------- */
/* Theme → CSS variables (same mapping as the storefront)                       */
/* -------------------------------------------------------------------------- */

const FONT_LINK_ID = "myshop-storefront-fonts"
const FONT_HREF =
  "https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&family=Outfit:wght@400;500;600;700;800&family=Playfair+Display:ital,wght@0,400;0,600;0,700;1,400&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Source+Serif+4:opsz,wght@8..60,400;8..60,600&display=swap"

function useStorefrontFonts() {
  useEffect(() => {
    if (typeof document === "undefined") return
    if (document.getElementById(FONT_LINK_ID)) return
    const link = document.createElement("link")
    link.id = FONT_LINK_ID
    link.rel = "stylesheet"
    link.href = FONT_HREF
    document.head.appendChild(link)
  }, [])
}

function luminance(hex: string): number {
  const clean = hex.replace("#", "").trim()
  if (clean.length !== 6) return 0.5
  const ch = [0, 2, 4].map((o) => {
    const v = parseInt(clean.slice(o, o + 2), 16) / 255
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2]
}

function themeVars(tokens: ThemeSettingsShape["tokens"]): CSSProperties {
  const dark = luminance(tokens.bg_canvas) < 0.42
  const annLow =
    tokens.announcement_bg.toLowerCase() === tokens.accent_primary.toLowerCase() ||
    Math.abs(luminance(tokens.announcement_bg) - luminance(tokens.accent_primary)) < 0.09
  const radius = Math.min(Math.max(tokens.border_radius_px, 0), 16)
  const display =
    tokens.font_pair === "playfair-source"
      ? "'Playfair Display', Georgia, serif"
      : tokens.font_pair === "outfit-dm"
        ? "'Outfit', 'DM Sans', system-ui, sans-serif"
        : "'Plus Jakarta Sans', 'DM Sans', system-ui, sans-serif"
  const body =
    tokens.font_pair === "playfair-source"
      ? "'Source Serif 4', Georgia, serif"
      : "'DM Sans', system-ui, sans-serif"

  return {
    "--shop-bg": tokens.bg_canvas,
    "--shop-surface": tokens.bg_surface,
    "--shop-subtle": tokens.bg_subtle,
    "--shop-border": tokens.border_subtle,
    "--shop-fg": tokens.fg_primary,
    "--shop-muted": tokens.fg_muted,
    "--shop-accent": tokens.accent_primary,
    "--shop-accent-hover": tokens.accent_hover,
    "--shop-accent-soft": tokens.accent_soft,
    "--shop-accent-fg": tokens.accent_foreground,
    "--shop-announcement-bg": tokens.announcement_bg,
    "--shop-announcement-fg": tokens.announcement_fg,
    "--shop-announcement-badge-bg": annLow
      ? dark
        ? "rgba(255,255,255,0.14)"
        : "rgba(15,23,42,0.08)"
      : tokens.accent_primary,
    "--shop-announcement-badge-fg": annLow ? tokens.announcement_fg : tokens.accent_foreground,
    "--shop-radius": `${radius}px`,
    "--shop-section-y":
      tokens.section_spacing === "compact"
        ? "clamp(24px, 3.6cqw, 44px)"
        : tokens.section_spacing === "spacious"
          ? "clamp(56px, 7.2cqw, 104px)"
          : "clamp(40px, 5.4cqw, 72px)",
    "--shop-button-radius": tokens.button_shape === "rounded" ? `${radius}px` : "9999px",
    "--shop-content-max": tokens.content_width === "normal" ? "1120px" : "1440px",
    "--shop-font-display": display,
    "--shop-font-body": body,
    "--ms-font-display": display,
    "--ms-font-body": body,
  } as CSSProperties
}

/* -------------------------------------------------------------------------- */
/* Editable primitives                                                          */
/* -------------------------------------------------------------------------- */

const EditableCtx = createContext(false)

function Sec({ id, children }: { id: SectionId; children: ReactNode }) {
  const editable = useContext(EditableCtx)
  return (
    <div
      className="msp-sec"
      data-section={id}
      data-section-label={SECTION_LABELS[id]}
      tabIndex={editable ? 0 : undefined}
      aria-label={editable ? `Secção ${SECTION_LABELS[id]}` : undefined}
    >
      {children}
    </div>
  )
}

function El({
  k,
  as = "span",
  className = "",
  style,
  children,
}: {
  k: EditableElementKey
  as?: ElementType
  className?: string
  style?: CSSProperties
  children: ReactNode
}) {
  const editable = useContext(EditableCtx)
  const Tag = as
  const def = getEditableElement(k)
  if (!editable) {
    return (
      <Tag className={className} style={style}>
        {children}
      </Tag>
    )
  }
  return (
    <Tag
      className={`msp-el ${className}`}
      style={style}
      data-editable-element={k}
      data-el-label={def?.label ?? k}
      tabIndex={0}
      aria-label={`Personalizar ${def?.label ?? k}`}
    >
      {children}
    </Tag>
  )
}

/* -------------------------------------------------------------------------- */
/* Geometry                                                                     */
/* -------------------------------------------------------------------------- */

type Rect = { top: number; left: number; width: number; height: number }

type HoverTarget = {
  kind: "section" | "element"
  key: string
  label: string
  rect: Rect
}

const TOOLBAR_W = 560
const SNAP = 6

function rectWithin(root: HTMLElement, node: Element): Rect {
  const r = root.getBoundingClientRect()
  const n = node.getBoundingClientRect()
  return { top: n.top - r.top, left: n.left - r.left, width: n.width, height: n.height }
}

function sameRect(a: Rect | null, b: Rect | null) {
  if (!a || !b) return a === b
  return (
    Math.abs(a.top - b.top) < 0.5 &&
    Math.abs(a.left - b.left) < 0.5 &&
    Math.abs(a.width - b.width) < 0.5 &&
    Math.abs(a.height - b.height) < 0.5
  )
}

function findTarget(target: EventTarget | null, root: HTMLElement) {
  if (!(target instanceof Element)) return null
  if (target.closest(".msp-qt")) return null
  const el = target.closest<HTMLElement>("[data-editable-element]")
  if (el && root.contains(el)) return { kind: "element" as const, node: el }
  const sec = target.closest<HTMLElement>("[data-section]")
  if (sec && root.contains(sec)) return { kind: "section" as const, node: sec }
  return null
}

/* -------------------------------------------------------------------------- */
/* Component                                                                    */
/* -------------------------------------------------------------------------- */

export const ThemePreviewCanvas = ({
  settings,
  sections = [],
  focusSection,
  viewport,
  inspectorEnabled = true,
  onSelectSection,
  selectedElement = null,
  onSelectElement,
  onSettingsChange,
  onSectionsChange,
  onEditBoth,
  catalog = null,
  alignmentAssistant = false,
}: ThemePreviewCanvasProps) => {
  useStorefrontFonts()
  const { tokens, brand, announcement, header, hero, editorial, footer } = settings
  const styles = settings.elements
  const editable = Boolean(onSelectSection && inspectorEnabled)
  const mobile = viewport === "mobile"

  const rootRef = useRef<HTMLDivElement>(null)
  const frameRef = useRef<number | null>(null)
  const [hover, setHover] = useState<HoverTarget | null>(null)
  const [sectionRect, setSectionRect] = useState<Rect | null>(null)
  const [elementRect, setElementRect] = useState<Rect | null>(null)
  const [rootSize, setRootSize] = useState({ width: 0, height: 0 })
  const [textEdit, setTextEdit] = useState<{ key: string; n: number } | null>(null)
  const [failedImages, setFailedImages] = useState<Record<string, true>>({})

  const img = (url?: string | null) => {
    const resolved = resolveBundledAdminAssetUrl(url)
    return resolved && !failedImages[resolved] ? resolved : null
  }
  const onImgError = (src: string) =>
    setFailedImages((prev) => (prev[src] ? prev : { ...prev, [src]: true }))

  /* ---------- measuring selected boxes ---------- */
  const measure = useCallback(() => {
    const root = rootRef.current
    if (!root) return
    const secNode =
      focusSection !== "all"
        ? root.querySelector(`[data-section="${focusSection}"]`)
        : null
    const nextSec = secNode ? rectWithin(root, secNode) : null
    const elNode = selectedElement
      ? root.querySelector(`[data-editable-element="${selectedElement}"]`)
      : null
    const nextEl = elNode ? rectWithin(root, elNode) : null
    setSectionRect((cur) => (sameRect(cur, nextSec) ? cur : nextSec))
    setElementRect((cur) => (sameRect(cur, nextEl) ? cur : nextEl))
    setRootSize((cur) =>
      cur.width === root.offsetWidth && cur.height === root.offsetHeight
        ? cur
        : { width: root.offsetWidth, height: root.offsetHeight }
    )
  }, [focusSection, selectedElement])

  useLayoutEffect(() => {
    measure()
  }, [measure, settings, sections, viewport, catalog, editable])

  useEffect(() => {
    const root = rootRef.current
    if (!root || typeof ResizeObserver === "undefined") return
    const ro = new ResizeObserver(() => {
      measure()
      setHover(null)
    })
    ro.observe(root)
    return () => ro.disconnect()
  }, [measure])

  useEffect(
    () => () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current)
    },
    []
  )

  // Leaving edit mode clears transient chrome.
  useEffect(() => {
    if (!editable) setHover(null)
  }, [editable])

  /* ---------- pointer interactions ---------- */
  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!editable) return
    const root = rootRef.current
    if (!root) return
    const target = event.target
    if (frameRef.current !== null) return
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = null
      const found = findTarget(target, root)
      if (!found) {
        setHover((cur) => (cur ? null : cur))
        return
      }
      const key =
        found.kind === "element"
          ? found.node.dataset.editableElement ?? ""
          : found.node.dataset.section ?? ""
      const label =
        found.kind === "element"
          ? found.node.dataset.elLabel ?? ""
          : found.node.dataset.sectionLabel ?? ""
      const rect = rectWithin(root, found.node)
      setHover((cur) =>
        cur && cur.key === key && cur.kind === found.kind && sameRect(cur.rect, rect)
          ? cur
          : { kind: found.kind, key, label, rect }
      )
    })
  }

  const selectFromTarget = (target: EventTarget | null, openText: boolean) => {
    const root = rootRef.current
    if (!root) return false
    const found = findTarget(target, root)
    if (!found) return false
    if (found.kind === "element") {
      const key = found.node.dataset.editableElement as EditableElementKey
      const sec = ELEMENT_SECTION[key.split(".")[0]]
      if (sec && sec !== focusSection) onSelectSection?.(sec)
      onSelectElement?.(key)
      setTextEdit(openText ? { key, n: Date.now() } : null)
    } else {
      onSelectElement?.(null)
      onSelectSection?.(found.node.dataset.section as SectionId)
    }
    return true
  }

  const handleClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (!editable) return
    if (!selectFromTarget(event.target, false)) onSelectElement?.(null)
  }

  const handleDoubleClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (!editable) return
    selectFromTarget(event.target, true)
  }

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!editable) return
    if (event.key === "Escape" && selectedElement) {
      event.preventDefault()
      onSelectElement?.(null)
      return
    }
    if (event.key === "Enter" || event.key === " ") {
      const t = event.target as HTMLElement
      if (t.matches("[data-editable-element], [data-section]")) {
        event.preventDefault()
        selectFromTarget(t, event.key === "Enter" && t.matches("[data-editable-element]"))
      }
    }
  }

  /* ---------- element editing ---------- */
  const elementDef = selectedElement ? getEditableElement(selectedElement) : null
  const elementStyle: ElementStyle = selectedElement ? styles?.[selectedElement] ?? {} : {}
  const elementText = elementDef ? readElementText(settings, sections, elementDef.key) : ""

  const palette = useMemo(
    () =>
      Array.from(
        new Set(
          [
            tokens.fg_primary,
            tokens.fg_muted,
            tokens.accent_primary,
            tokens.accent_hover,
            tokens.accent_soft,
            tokens.bg_subtle,
            tokens.bg_surface,
            tokens.announcement_bg,
            "#FFFFFF",
            "#09090B",
          ].map((c) => c.toUpperCase())
        )
      ).slice(0, 10),
    [tokens]
  )

  const applyStyle = (patch: Partial<ElementStyle>) => {
    if (!selectedElement || !onSettingsChange) return
    onSettingsChange(setElementStyle(settings, selectedElement, patch))
  }

  const resetStyle = () => {
    if (!selectedElement || !onSettingsChange) return
    onSettingsChange(clearElementStyle(settings, selectedElement))
  }

  const changeText = (value: string) => {
    if (!selectedElement) return
    const result = writeElementText(settings, sections, selectedElement, value)
    const settingsChanged = result.settings !== settings
    const sectionsChanged = JSON.stringify(result.sections) !== JSON.stringify(sections)
    if (settingsChanged && sectionsChanged && onEditBoth) onEditBoth(result)
    else if (settingsChanged) onSettingsChange?.(result.settings)
    else if (sectionsChanged) onSectionsChange?.(result.sections)
  }

  /* ---------- derived content ---------- */
  const storySection = sections.find((s) => s.type === "brand_story")
  const heroSection = sections.find((s) => s.type === "hero_banner")
  const showEditorial = storySection ? storySection.enabled : true
  const storyCentered = storySection?.settings?.alignment === "centered"
  const heroCompact = heroSection?.settings?.density === "compact"
  const catalogContent = readCatalogContent(sections)
  const editorialContent = readEditorialContent(sections)
  const heroImage = img(hero.image_url)
  const editorialImage = img(editorial.image_url)
  const logoImage = img(brand.logo_url)
  const products = catalog?.products ?? []
  const visibleProducts = products.slice(0, catalogContent.maxProducts)
  const collections = catalog?.collections ?? []

  const storeMark = (compact: boolean) =>
    logoImage ? (
      <img
        src={logoImage}
        alt=""
        onError={() => onImgError(logoImage)}
        className={`msp-mark msp-mark--img ${compact ? "is-compact" : ""}`}
      />
    ) : (
      <span className={`msp-mark ${compact ? "is-compact" : ""}`}>
        {brand.store_name.slice(0, 2).toUpperCase()}
      </span>
    )

  /* ---------- guides ---------- */
  const guides = (() => {
    if (!alignmentAssistant || !elementRect || !sectionRect) return null
    const el = elementRect
    const sec = sectionRect
    const cx = el.left + el.width / 2
    const scx = sec.left + sec.width / 2
    // Content edges: the section's inner container, not the full-bleed band.
    const containerNode = rootRef.current
      ?.querySelector(`[data-editable-element="${selectedElement}"]`)
      ?.closest(".shop-container")
    const inner = containerNode && rootRef.current ? rectWithin(rootRef.current, containerNode) : sec
    const pad = containerNode ? parseFloat(getComputedStyle(containerNode).paddingLeft) || 0 : 0
    const innerLeft = inner.left + pad
    const innerRight = inner.left + inner.width - pad
    const lines = [
      { x: innerLeft, on: Math.abs(el.left - innerLeft) <= SNAP, key: "l" },
      { x: scx, on: Math.abs(cx - scx) <= SNAP, key: "c" },
      { x: innerRight, on: Math.abs(el.left + el.width - innerRight) <= SNAP, key: "r" },
    ]
    const status = lines[1].on
      ? "Centrado na secção"
      : lines[0].on
        ? "Alinhado à esquerda"
        : lines[2].on
          ? "Alinhado à direita"
          : `${Math.round(el.left - innerLeft)} px da margem`
    return (
      <div className="msp-guides" aria-hidden="true">
        {lines.map((l) => (
          <span
            key={l.key}
            className={`msp-guide msp-guide--v ${l.on ? "is-snapped" : ""}`}
            style={{ left: l.x, top: sec.top, height: sec.height }}
          />
        ))}
        <span
          className="msp-guide msp-guide--h"
          style={{ top: el.top + el.height / 2, left: sec.left, width: sec.width }}
        />
        <span className="msp-guide-pill" style={{ top: Math.max(4, el.top - 30), left: el.left + el.width + 8 }}>
          {status}
        </span>
      </div>
    )
  })()

  /* ---------- toolbar anchor ---------- */
  const toolbarAnchor = (() => {
    if (!elementRect) return null
    const width = Math.min(TOOLBAR_W, rootSize.width - 16)
    let left = elementRect.left + elementRect.width / 2 - width / 2
    left = Math.max(8, Math.min(left, rootSize.width - width - 8))
    const below = elementRect.top + elementRect.height + 12
    const placement: "below" | "above" =
      below + 120 > rootSize.height && elementRect.top > 140 ? "above" : "below"
    const top = placement === "below" ? below : elementRect.top - 12
    return { top, left, placement }
  })()

  const hoverVisible =
    editable &&
    hover &&
    !(hover.kind === "element" && hover.key === selectedElement) &&
    !(hover.kind === "section" && hover.key === focusSection)

  const footerYear = new Date().getFullYear()

  return (
    <div className="msp-stage" data-viewport={viewport}>
      <div
        ref={rootRef}
        className={`msp ${mobile ? "is-mobile" : ""} ${editable ? "is-editing" : ""}`}
        style={themeVars(tokens)}
        data-theme-preview-canvas="true"
        onPointerMove={handlePointerMove}
        onPointerLeave={() => setHover(null)}
        onClick={handleClick}
        onDoubleClick={handleDoubleClick}
        onKeyDown={handleKeyDown}
      >
        <EditableCtx.Provider value={editable}>
          <div className="msp-page">
            {announcement.enabled && (
              <Sec id="announcement">
                <div className="msp-ann">
                  {announcement.badge ? (
                    <El
                      k="announcement.badge"
                      className="msp-ann__badge"
                      style={elementButtonStyle(styles, "announcement.badge")}
                    >
                      {announcement.badge}
                    </El>
                  ) : (
                    <Gem width={14} height={14} className="msp-ann__icon" />
                  )}
                  <El k="announcement.text" className="msp-ann__text" style={elementTextStyle(styles, "announcement.text")}>
                    {announcement.text}
                  </El>
                  <ArrowUpRight width={14} height={14} className="msp-ann__icon" />
                </div>
              </Sec>
            )}

            <Sec id="header">
              <header className="msp-header">
                <div className="shop-container msp-header__inner">
                  <div className="msp-header__brand">
                    <span className="msp-icon-btn">
                      <Menu width={19} height={19} />
                    </span>
                    {storeMark(mobile)}
                    <El
                      k="header.brand"
                      className="msp-header__name"
                      style={elementTextStyle(styles, "header.brand")}
                    >
                      {brand.store_name}
                    </El>
                  </div>
                  <nav className="shop-nav msp-header__nav" aria-label="Navegação da loja">
                    {header.nav_links.slice(0, 5).map((link, idx) => (
                      <span key={`${link.label}-${idx}`} className="msp-nav-link">
                        {link.label}
                      </span>
                    ))}
                  </nav>
                  <div className="msp-header__utils">
                    {header.show_search && (
                      <span className="msp-icon-btn">
                        <Search width={17} height={17} />
                      </span>
                    )}
                    <span className="shop-util msp-icon-btn">
                      <Heart width={17} height={17} />
                    </span>
                    <span className="shop-util msp-account">
                      <UserRound width={18} height={18} />
                      <span>Conta</span>
                    </span>
                    <span className="msp-icon-btn">
                      <ShoppingBag width={17} height={17} />
                    </span>
                  </div>
                </div>
              </header>
            </Sec>

            <Sec id="hero">
              <section className="msp-hero" data-compact={heroCompact ? "true" : undefined}>
                {hero.layout_variant === "ribbon_card" && (
                  <div className="shop-container msp-hero__pad">
                    <div className="msp-hero-ribbon">
                      {heroImage ? (
                        <img src={heroImage} alt="" onError={() => onImgError(heroImage)} className="msp-cover" />
                      ) : (
                        <div className="msp-cover msp-cover--soft" />
                      )}
                      <div className="msp-hero-ribbon__body">
                        {hero.badge && <span className="msp-hero-ribbon__badge">{hero.badge}</span>}
                        <El
                          k="hero.headline"
                          as="h1"
                          className="shop-hero-title msp-hero-ribbon__title"
                          style={{ ...elementTextStyle(styles, "hero.headline"), alignSelf: elementAlignSelf(styles, "hero.headline") }}
                        >
                          {hero.headline}
                        </El>
                        <El
                          k="hero.subheadline"
                          as="p"
                          className="shop-lead msp-muted msp-maxw-md"
                          style={{ ...elementTextStyle(styles, "hero.subheadline"), alignSelf: elementAlignSelf(styles, "hero.subheadline") }}
                        >
                          {hero.subheadline}
                        </El>
                        <El
                          k="hero.cta"
                          className="msp-btn msp-btn--accent"
                          style={{ ...elementButtonStyle(styles, "hero.cta"), alignSelf: elementAlignSelf(styles, "hero.cta") }}
                        >
                          {hero.cta_label}
                        </El>
                      </div>
                    </div>
                  </div>
                )}

                {hero.layout_variant === "split_showcase" && (
                  <div className="shop-container shop-hero-split shop-section-y msp-hero-split">
                    <div className="msp-stack msp-maxw-xl">
                      <div className="msp-inline">
                        <El
                          k="hero.eyebrow"
                          className="msp-eyebrow msp-accent"
                          style={{ ...elementTextStyle(styles, "hero.eyebrow"), alignSelf: elementAlignSelf(styles, "hero.eyebrow") }}
                        >
                          {hero.eyebrow}
                        </El>
                        {hero.badge && <span className="msp-soft-badge">{hero.badge}</span>}
                      </div>
                      <El
                        k="hero.headline"
                        as="h1"
                        className="shop-hero-title msp-display"
                        style={{ ...elementTextStyle(styles, "hero.headline"), alignSelf: elementAlignSelf(styles, "hero.headline") }}
                      >
                        {hero.headline}
                      </El>
                      <El
                        k="hero.subheadline"
                        as="p"
                        className="shop-lead msp-muted msp-maxw-md"
                        style={{ ...elementTextStyle(styles, "hero.subheadline"), alignSelf: elementAlignSelf(styles, "hero.subheadline") }}
                      >
                        {hero.subheadline}
                      </El>
                      <div className="msp-inline msp-pt">
                        <El
                          k="hero.cta"
                          className="msp-btn msp-btn--accent msp-btn--lg"
                          style={{ ...elementButtonStyle(styles, "hero.cta"), alignSelf: elementAlignSelf(styles, "hero.cta") }}
                        >
                          {hero.cta_label}
                        </El>
                        <span className="msp-link">Ver novidades</span>
                      </div>
                    </div>
                    <div className="msp-hero-split__media">
                      {heroImage ? (
                        <img src={heroImage} alt="" onError={() => onImgError(heroImage)} className="msp-cover" />
                      ) : (
                        <div className="msp-cover msp-cover--soft" />
                      )}
                    </div>
                  </div>
                )}

                {hero.layout_variant === "full_bleed" && (
                  <div className="shop-container msp-hero__pad">
                    <div className="msp-hero-bleed">
                      {heroImage ? (
                        <img src={heroImage} alt="" onError={() => onImgError(heroImage)} className="msp-cover msp-cover--right" />
                      ) : (
                        <div className="msp-cover msp-cover--soft" />
                      )}
                      <div className="msp-hero-bleed__shade" aria-hidden="true" />
                      <div className="msp-hero-bleed__body">
                        <div className="msp-stack msp-maxw-xl">
                          <div className="msp-inline">
                            <El
                              k="hero.eyebrow"
                              className="msp-eyebrow msp-eyebrow--light"
                              style={{ ...elementTextStyle(styles, "hero.eyebrow"), alignSelf: elementAlignSelf(styles, "hero.eyebrow") }}
                            >
                              {hero.eyebrow}
                            </El>
                            {hero.badge && <span className="msp-glass-badge">{hero.badge}</span>}
                          </div>
                          <El
                            k="hero.headline"
                            as="h1"
                            className="shop-hero-title msp-display msp-on-dark"
                            style={{ ...elementTextStyle(styles, "hero.headline"), alignSelf: elementAlignSelf(styles, "hero.headline") }}
                          >
                            {hero.headline}
                          </El>
                          <El
                            k="hero.subheadline"
                            as="p"
                            className="shop-lead msp-on-dark-muted msp-maxw-md"
                            style={{ ...elementTextStyle(styles, "hero.subheadline"), alignSelf: elementAlignSelf(styles, "hero.subheadline") }}
                          >
                            {hero.subheadline}
                          </El>
                          <div className="msp-inline msp-pt">
                            <El
                              k="hero.cta"
                              className="msp-btn msp-btn--white msp-btn--lg"
                              style={{ ...elementButtonStyle(styles, "hero.cta"), alignSelf: elementAlignSelf(styles, "hero.cta") }}
                            >
                              <span>{hero.cta_label}</span>
                              <ArrowRight width={16} height={16} />
                            </El>
                            <span className="msp-link msp-on-dark-muted">Ver destaques</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </section>
            </Sec>

            <Sec id="catalog">
              <section className="shop-section-y">
                <div className="shop-container">
                  <div className="msp-catalog__head">
                    <div className="msp-stack msp-stack--tight">
                      {(catalogContent.eyebrow || editable) && (
                        <El
                          k="catalog.eyebrow"
                          className={`msp-small msp-muted ${catalogContent.eyebrow ? "" : "msp-placeholder"}`}
                          style={elementTextStyle(styles, "catalog.eyebrow")}
                        >
                          {catalogContent.eyebrow || "Adicionar sobretítulo"}
                        </El>
                      )}
                      <El k="catalog.title" as="h2" className="shop-section-title msp-display" style={elementTextStyle(styles, "catalog.title")}>
                        {catalogContent.title}
                      </El>
                      {(catalogContent.subtitle || editable) && (
                        <El
                          k="catalog.subtitle"
                          as="p"
                          className={`shop-lead msp-muted msp-maxw-md ${catalogContent.subtitle ? "" : "msp-placeholder"}`}
                          style={elementTextStyle(styles, "catalog.subtitle")}
                        >
                          {catalogContent.subtitle || "Adicionar descrição da coleção"}
                        </El>
                      )}
                      {collections.length > 0 && (
                        <div className="msp-collections">
                          {collections.slice(0, 3).map((title, idx, arr) => (
                            <span key={title}>
                              {title}
                              {idx < arr.length - 1 && <span className="msp-collections__sep">/</span>}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <El k="catalog.cta" className="msp-chip-link" style={elementTextStyle(styles, "catalog.cta")}>
                      {catalogContent.ctaLabel}
                      <ArrowRight width={14} height={14} />
                    </El>
                  </div>

                  {!catalog || catalog.loading ? (
                    <div className="shop-product-grid" data-columns={catalogContent.columns} aria-hidden="true">
                      {Array.from({ length: catalogContent.maxProducts }).map((_, idx) => (
                        <div key={idx} className="msp-card msp-card--skeleton">
                          <div className="msp-card__media" />
                          <span className="msp-skel msp-skel--sm" />
                          <span className="msp-skel" />
                          <span className="msp-skel msp-skel--xs" />
                        </div>
                      ))}
                    </div>
                  ) : visibleProducts.length === 0 ? (
                    <div className="msp-empty">
                      <span className="msp-empty__icon">
                        <Store width={20} height={20} />
                      </span>
                      <p className="msp-empty__title">Ainda sem produtos publicados</p>
                      <p className="msp-empty__text">
                        {catalog.failed
                          ? "Não foi possível carregar o catálogo desta loja."
                          : "Assim que publicar produtos nesta loja, eles aparecem aqui exatamente como os clientes os veem."}
                      </p>
                    </div>
                  ) : (
                    <div className="shop-product-grid" data-columns={catalogContent.columns}>
                      {visibleProducts.map((product) => (
                        <article key={product.id} className="msp-card">
                          <div className="msp-card__media">
                            {product.image && !failedImages[product.image] ? (
                              <img src={product.image} alt={product.title} loading="lazy" onError={() => onImgError(product.image!)} />
                            ) : (
                              <span className="msp-card__noimg">
                                <ImageOff width={24} height={24} />
                              </span>
                            )}
                            <span className="msp-card__fav">
                              <Heart width={16} height={16} />
                            </span>
                          </div>
                          <div className="msp-card__body">
                            <span className="msp-card__eyebrow">{product.eyebrow || "Catálogo"}</span>
                            <span className="msp-card__title">{product.title}</span>
                            <div className="msp-card__foot">
                              <span className="msp-card__price">
                                {product.originalPrice && <s>{product.originalPrice}</s>}
                                <span data-sale={product.isSale ? "true" : undefined}>{product.price}</span>
                              </span>
                              <span className="msp-card__bag">
                                <ShoppingBag width={14} height={14} />
                              </span>
                            </div>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            </Sec>

            {showEditorial && (
              <Sec id="editorial">
                <section className="shop-section-y">
                  <div className="shop-container">
                    <div className={`shop-editorial-grid msp-story ${storyCentered ? "is-centered" : ""}`}>
                      <div className="msp-story__media">
                        {editorialImage ? (
                          <img src={editorialImage} alt="" onError={() => onImgError(editorialImage)} className="msp-cover" />
                        ) : (
                          <div className="msp-cover msp-cover--soft" />
                        )}
                      </div>
                      <div className="msp-stack msp-maxw-xl">
                        <El k="editorial.eyebrow" className="msp-eyebrow msp-muted" style={elementTextStyle(styles, "editorial.eyebrow")}>
                          {editorialContent.eyebrow || `Sobre ${brand.store_name}`}
                        </El>
                        <El
                          k="editorial.title"
                          as="h2"
                          className="shop-editorial-title msp-display"
                          style={{ ...elementTextStyle(styles, "editorial.title"), alignSelf: elementAlignSelf(styles, "editorial.title") }}
                        >
                          {editorial.title}
                        </El>
                        <El
                          k="editorial.body"
                          as="p"
                          className="shop-lead msp-muted"
                          style={{ ...elementTextStyle(styles, "editorial.body"), alignSelf: elementAlignSelf(styles, "editorial.body") }}
                        >
                          {editorial.body}
                        </El>
                        <div className="msp-pt">
                          <El k="editorial.cta" className="msp-btn msp-btn--accent" style={elementButtonStyle(styles, "editorial.cta")}>
                            <span>{editorialContent.ctaLabel}</span>
                            <ArrowRight width={16} height={16} />
                          </El>
                        </div>
                      </div>
                    </div>
                  </div>
                </section>
              </Sec>
            )}

            <Sec id="footer">
              <footer className="msp-footer">
                <div className="shop-container">
                  <div className="shop-footer-grid msp-footer__grid">
                    <div className="msp-stack msp-stack--tight msp-maxw-xs">
                      <div className="msp-inline">
                        {storeMark(true)}
                        <span className="msp-footer__name" style={elementTextStyle(styles, "header.brand")}>
                          {brand.store_name}
                        </span>
                      </div>
                      {(brand.tagline || editable) && (
                        <El
                          k="footer.tagline"
                          as="p"
                          className={`msp-small msp-muted ${brand.tagline ? "" : "msp-placeholder"}`}
                          style={elementTextStyle(styles, "footer.tagline")}
                        >
                          {brand.tagline || "Adicionar descrição da loja"}
                        </El>
                      )}
                    </div>
                    <div className="msp-footer__cols">
                      <FooterColumn title="Coleções">
                        {(collections.length ? collections.slice(0, 3) : ["Todo o catálogo"]).map((c) => (
                          <li key={c}>{c}</li>
                        ))}
                      </FooterColumn>
                      <FooterColumn title="Categorias">
                        <li>Favoritos</li>
                        <li>Conta</li>
                        <li>Carrinho</li>
                      </FooterColumn>
                      <FooterColumn title="Políticas">
                        <li>Envios</li>
                        <li>Devoluções</li>
                        <li>Privacidade</li>
                        <li>Termos</li>
                      </FooterColumn>
                    </div>
                  </div>
                  <div className="msp-footer__bar">
                    <El k="footer.copyright" className="msp-small msp-muted" style={elementTextStyle(styles, "footer.copyright")}>
                      © {footerYear} {footer.copyright_owner}. Todos os direitos reservados.
                    </El>
                    <span className="msp-small msp-muted">
                      Powered by <strong>Mindshop</strong>
                    </span>
                  </div>
                </div>
              </footer>
            </Sec>
          </div>
        </EditableCtx.Provider>

        {editable && (
          <div className="msp-overlay" aria-hidden="true">
            {hoverVisible && hover && (
              <span
                className={`msp-box msp-box--hover msp-box--${hover.kind}`}
                style={{
                  transform: `translate(${hover.rect.left}px, ${hover.rect.top}px)`,
                  width: hover.rect.width,
                  height: hover.rect.height,
                }}
              >
                <span className="msp-box__tag" data-inside={hover.rect.top < 26 ? "true" : undefined}>
                  {hover.label}
                </span>
              </span>
            )}
            {sectionRect && focusSection !== "all" && (
              <span
                className="msp-box msp-box--section msp-box--selected"
                style={{
                  transform: `translate(${sectionRect.left}px, ${sectionRect.top}px)`,
                  width: sectionRect.width,
                  height: sectionRect.height,
                }}
              >
                {!selectedElement && (
                  <span className="msp-box__tag" data-inside={sectionRect.top < 26 ? "true" : undefined}>
                    {SECTION_LABELS[focusSection as SectionId]}
                  </span>
                )}
              </span>
            )}
            {elementRect && elementDef && (
              <span
                className="msp-box msp-box--element msp-box--selected"
                style={{
                  transform: `translate(${elementRect.left - 4}px, ${elementRect.top - 4}px)`,
                  width: elementRect.width + 8,
                  height: elementRect.height + 8,
                }}
              />
            )}
          </div>
        )}

        {editable && guides}

        {editable && elementDef && toolbarAnchor && onSettingsChange && (
          <QuickToolbar
            key={`${elementDef.key}-${textEdit?.key === elementDef.key ? textEdit.n : 0}`}
            element={elementDef}
            text={elementText}
            style={elementStyle}
            palette={palette}
            anchor={toolbarAnchor}
            startEditing={textEdit?.key === elementDef.key}
            onStyleChange={applyStyle}
            onReset={resetStyle}
            onTextChange={changeText}
            onClose={() => onSelectElement?.(null)}
          />
        )}
      </div>
    </div>
  )
}

function FooterColumn({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="msp-footer__col">
      <span className="msp-footer__title">{title}</span>
      <ul>{children}</ul>
    </div>
  )
}
