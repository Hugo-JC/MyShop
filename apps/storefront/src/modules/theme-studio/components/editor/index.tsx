"use client"

import type { AdminMyshopStoreDTO } from "@lib/data/themes"
import type {
  ElementAlignment,
  SectionInstance,
  ThemeSettings,
  ThemeValidationReport,
} from "@lib/theme-engine/contracts"
import {
  getEditableElement,
  setElementStyle,
  type EditableElementKey,
} from "@lib/theme-engine/elements"
import type { StudioCatalog } from "@modules/theme-studio/lib/types"
import { createNextUniqueNavLink } from "@lib/util/nav-links"
import AssistantPanel from "@modules/theme-studio/components/editor/assistant-panel"
import SectionSettingsPanel from "@modules/theme-studio/components/editor/section-settings-panel"
import StructurePanel from "@modules/theme-studio/components/editor/structure-panel"
import ThemeSettingsPanel from "@modules/theme-studio/components/editor/theme-settings-panel"
import StorefrontPreview, {
  type PreviewSection,
  type PreviewViewport,
} from "@modules/theme-studio/components/storefront-preview"
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowUpRight,
  BatteryFull,
  Check,
  ChevronLeft,
  Eye,
  Home,
  Layers,
  LayoutGrid,
  Lock,
  Monitor,
  MoreHorizontal,
  Palette,
  PanelLeftOpen,
  Redo2,
  Ruler,
  Save,
  Signal,
  Smartphone,
  Sparkles,
  Store,
  Undo2,
  Wifi,
  X,
} from "lucide-react"
import { useEffect, useRef, useState } from "react"

export type EditorPanel = "sections" | "theme"

type ThemeEditorProps = {
  store: AdminMyshopStoreDTO
  settings: ThemeSettings
  sections: SectionInstance[]
  catalog?: StudioCatalog | null
  report: ThemeValidationReport
  themeName: string
  initialPanel?: EditorPanel
  initialSection?: PreviewSection | null
  isDirty: boolean
  isSaving: boolean
  canUndo: boolean
  canRedo: boolean
  onSettingsChange: (next: ThemeSettings, coalesceKey?: string) => void
  onSectionsChange: (next: SectionInstance[], coalesceKey?: string) => void
  onUndo: () => void
  onRedo: () => void
  onSave: () => void
  onSaveDraft: () => void
  onBack: () => void
  onPreviewDraft: () => void
  onPreviewLive: () => void
}

function patchSection(
  sections: SectionInstance[],
  type: SectionInstance["type"],
  patch: { enabled?: boolean; settings?: Record<string, unknown> }
): SectionInstance[] {
  return sections.map((section) => {
    if (section.type !== type) return section
    return {
      ...section,
      enabled: patch.enabled ?? section.enabled,
      settings: { ...section.settings, ...(patch.settings ?? {}) },
    }
  })
}

const PANEL_TABS: Array<{
  id: EditorPanel
  label: string
  icon: typeof Layers
}> = [
  { id: "sections", label: "Estrutura", icon: Layers },
  { id: "theme", label: "Tema", icon: Palette },
]

export default function ThemeEditor({
  store,
  settings,
  sections,
  catalog,
  report,
  themeName,
  initialPanel = "sections",
  initialSection = null,
  isDirty,
  isSaving,
  canUndo,
  canRedo,
  onSettingsChange,
  onSectionsChange,
  onUndo,
  onRedo,
  onSave,
  onSaveDraft,
  onBack,
  onPreviewDraft,
  onPreviewLive,
}: ThemeEditorProps) {
  const [panel, setPanel] = useState<EditorPanel>(initialPanel)
  const [selectedSection, setSelectedSection] =
    useState<PreviewSection | null>(initialSection)
  const [viewport, setViewport] = useState<PreviewViewport>("desktop")
  const [selectedElement, setSelectedElement] =
    useState<EditableElementKey | null>(null)
  const [alignmentAssistant, setAlignmentAssistant] = useState(false)
  const [assistantOpen, setAssistantOpen] = useState(false)
  const [leftPanelOpen, setLeftPanelOpen] = useState(true)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const menuTriggerRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (window.innerWidth < 768) setViewport("mobile")
  }, [])

  useEffect(() => {
    if (!menuOpen) return
    const onPointerDown = (event: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false)
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false)
        menuTriggerRef.current?.focus()
      }
    }
    window.addEventListener("pointerdown", onPointerDown)
    window.addEventListener("keydown", onKeyDown)
    return () => {
      window.removeEventListener("pointerdown", onPointerDown)
      window.removeEventListener("keydown", onKeyDown)
    }
  }, [menuOpen])

  const openSection = (section: PreviewSection) => {
    setPanel("sections")
    setSelectedSection(section)
    setSelectedElement(null)
    setLeftPanelOpen(true)
  }

  const handleSelectElement = (key: EditableElementKey | null) => {
    setSelectedElement(key)
    if (!key) return
    const def = getEditableElement(key)
    if (def) {
      setPanel("sections")
      setSelectedSection(def.section)
    }
  }

  const selectedElementDef = selectedElement
    ? getEditableElement(selectedElement)
    : null
  const selectedElementAlign = selectedElement
    ? settings.elements?.[selectedElement]?.align
    : undefined

  const applyElementAlign = (align: ElementAlignment) => {
    if (!selectedElement) return
    const nextAlign = selectedElementAlign === align ? undefined : align
    onSettingsChange(
      setElementStyle(settings, selectedElement, { align: nextAlign }),
      `element.${selectedElement}.align`
    )
  }

  const handleToggleAnnouncement = () => {
    onSettingsChange({
      ...settings,
      announcement: {
        ...settings.announcement,
        enabled: !settings.announcement.enabled,
      },
    })
  }

  const editorialEnabled =
    sections.find((section) => section.type === "brand_story")?.enabled ?? true

  const handleToggleEditorial = () => {
    onSectionsChange(
      patchSection(sections, "brand_story", {
        enabled: !editorialEnabled,
      })
    )
  }

  const handleAddNavLink = () => {
    if (settings.header.nav_links.length >= 5) return
    onSettingsChange({
      ...settings,
      header: {
        ...settings.header,
        nav_links: [
          ...settings.header.nav_links,
          createNextUniqueNavLink(settings.header.nav_links),
        ],
      },
    })
  }

  const visibleSectionCount =
    (settings.announcement.enabled ? 1 : 0) +
    1 +
    1 +
    1 +
    (editorialEnabled ? 1 : 0) +
    1

  const phoneChromeBackground = settings.announcement.enabled
    ? settings.tokens.announcement_bg
    : settings.tokens.bg_surface
  const phoneChromeForeground = settings.announcement.enabled
    ? settings.tokens.announcement_fg
    : settings.tokens.fg_primary

  const selectPanel = (next: EditorPanel) => {
    setPanel(next)
    if (next === "sections") setSelectedSection(null)
    setLeftPanelOpen(true)
  }

  return (
    <div
      className="theme-editor fixed inset-0 z-[240] flex flex-col overflow-hidden"
      data-testid="theme-editor"
    >
      <header className="relative z-50 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[var(--ed-line)] bg-[var(--ed-panel)] px-3 sm:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="Voltar à loja virtual"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--ed-line)] bg-[var(--ed-panel)] text-[var(--ed-ink-soft)] transition-colors hover:bg-[var(--ed-panel-soft)] hover:text-[var(--ed-ink)]"
          >
            <ChevronLeft className="h-[19px] w-[19px]" strokeWidth={2} />
          </button>

          {!leftPanelOpen && (
            <button
              type="button"
              onClick={() => setLeftPanelOpen(true)}
              aria-label="Abrir painel de edição"
              className="flex h-10 items-center gap-1.5 rounded-xl border border-[var(--ed-line)] bg-[var(--ed-panel)] px-3 text-[11.5px] font-semibold text-[var(--ed-ink-soft)] md:hidden"
            >
              <PanelLeftOpen className="h-4 w-4" />
              Editar
            </button>
          )}

          <span className="mx-1 hidden h-5 w-px bg-[var(--ed-line)] sm:block" />

          <div className="hidden min-w-0 items-center gap-2.5 sm:flex">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[var(--ed-brand-soft)] text-[var(--ed-brand)]">
              <Store className="h-[17px] w-[17px]" strokeWidth={1.9} />
            </span>
            <div className="min-w-0">
              <p className="max-w-[210px] truncate text-[12.5px] font-semibold leading-tight text-[var(--ed-ink)]">
                {store.name}
              </p>
              <p className="mt-0.5 text-[10.5px] text-[var(--ed-muted)]">
                Editor de tema
              </p>
            </div>
          </div>
        </div>

        <div className="pointer-events-none absolute left-1/2 hidden -translate-x-1/2 items-center gap-2.5 xl:flex">
          <span className="inline-flex items-center gap-2 text-[12.5px] font-semibold text-[var(--ed-ink)]">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--ed-select-soft)] text-[var(--ed-select)]">
              <Palette className="h-3.5 w-3.5" />
            </span>
            <span className="max-w-[240px] truncate">{themeName}</span>
          </span>
          <span className="inline-flex h-5 items-center rounded-md bg-[var(--ed-brand-soft)] px-2 text-[9.5px] font-semibold uppercase tracking-[0.07em] text-[var(--ed-brand-strong)]">
            Ativo
          </span>
          <span className="h-4 w-px bg-[var(--ed-line)]" />
          <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--ed-muted)]">
            <Home className="h-3.5 w-3.5" />
            Página inicial
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <div
            className="hidden items-center rounded-xl border border-[var(--ed-line)] bg-[var(--ed-panel-soft)] p-1 sm:flex"
            role="group"
            aria-label="Histórico de alterações"
          >
            <button
              type="button"
              aria-label="Desfazer"
              title="Desfazer (Ctrl+Z)"
              disabled={!canUndo}
              onClick={onUndo}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ed-ink-soft)] transition-colors hover:bg-[var(--ed-panel)] hover:text-[var(--ed-ink)] disabled:cursor-not-allowed disabled:opacity-30"
            >
              <Undo2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Refazer"
              title="Refazer (Ctrl+Shift+Z)"
              disabled={!canRedo}
              onClick={onRedo}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ed-ink-soft)] transition-colors hover:bg-[var(--ed-panel)] hover:text-[var(--ed-ink)] disabled:cursor-not-allowed disabled:opacity-30"
            >
              <Redo2 className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            aria-label={assistantOpen ? "Fechar assistente" : "Abrir assistente"}
            aria-pressed={assistantOpen}
            title="Assistente MyShop"
            onClick={() => setAssistantOpen((value) => !value)}
            className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-2.5 text-[11.5px] font-semibold transition-colors ${
              assistantOpen
                ? "border-[#cfdcff] bg-[var(--ed-select-soft)] text-[var(--ed-select)]"
                : "border-[var(--ed-line)] bg-[var(--ed-panel)] text-[var(--ed-ink-soft)] hover:bg-[var(--ed-panel-soft)]"
            }`}
          >
            <Sparkles className="h-4 w-4" />
            <span className="hidden 2xl:inline">Assistente</span>
          </button>

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              ref={menuTriggerRef}
              aria-label="Mais opções"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((value) => !value)}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--ed-line)] bg-[var(--ed-panel)] text-[var(--ed-ink-soft)] transition-colors hover:bg-[var(--ed-panel-soft)] hover:text-[var(--ed-ink)]"
            >
              <MoreHorizontal className="h-[18px] w-[18px]" />
            </button>
            {menuOpen && (
              <div className="absolute right-0 top-12 z-50 w-64 rounded-2xl border border-[var(--ed-line)] bg-[var(--ed-panel)] p-1.5 text-[var(--ed-ink)] shadow-[0_24px_60px_-20px_rgba(23,33,28,0.35)]">
                {[
                  {
                    label: "Guardar como rascunho",
                    icon: Save,
                    action: onSaveDraft,
                  },
                  {
                    label: "Pré-visualizar rascunho",
                    icon: Eye,
                    action: onPreviewDraft,
                  },
                  {
                    label: "Abrir loja pública",
                    icon: ArrowUpRight,
                    action: onPreviewLive,
                  },
                  {
                    label: "Sair do editor",
                    icon: X,
                    action: onBack,
                  },
                ].map((item) => {
                  const Icon = item.icon
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => {
                        setMenuOpen(false)
                        item.action()
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[12px] font-medium transition-colors hover:bg-[var(--ed-panel-soft)]"
                    >
                      <Icon className="h-3.5 w-3.5 text-[var(--ed-muted)]" />
                      {item.label}
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={!isDirty || isSaving}
            onClick={onSave}
            className={`ml-0.5 inline-flex h-10 min-w-[98px] items-center justify-center gap-1.5 rounded-xl px-4 text-[12px] font-semibold transition-all ${
              isDirty
                ? "bg-[var(--ed-ink)] text-white shadow-[0_10px_24px_-12px_rgba(23,33,28,0.65)] hover:bg-[#24322b]"
                : "cursor-default border border-[var(--ed-line)] bg-[var(--ed-panel-soft)] text-[var(--ed-muted)]"
            } disabled:opacity-80`}
          >
            {isSaving ? (
              <>
                <span className="h-3 w-3 animate-spin rounded-full border-[1.5px] border-white/35 border-t-white" />
                A guardar
              </>
            ) : isDirty ? (
              <>
                <Save className="h-3.5 w-3.5" />
                Guardar
              </>
            ) : (
              <>
                <Check className="h-3.5 w-3.5" strokeWidth={2.4} />
                Guardado
              </>
            )}
          </button>
        </div>
      </header>

      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {leftPanelOpen && (
          <button
            type="button"
            aria-label="Fechar painel de edição"
            onClick={() => setLeftPanelOpen(false)}
            className="absolute inset-0 z-30 bg-black/25 backdrop-blur-[1px] md:hidden"
          />
        )}

        <aside
          aria-label="Painel de edição"
          className={`absolute inset-y-0 left-0 z-40 flex w-[336px] max-w-[92vw] shrink-0 flex-col border-r border-[var(--ed-line)] bg-[var(--ed-panel)] shadow-[24px_0_60px_-32px_rgba(23,33,28,0.45)] transition-transform duration-200 md:static md:z-auto md:translate-x-0 md:shadow-none ${
            leftPanelOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div className="shrink-0 border-b border-[var(--ed-line)] bg-[var(--ed-panel)] px-4 pb-3.5 pt-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--ed-brand-soft)] text-[var(--ed-brand)]">
                  <LayoutGrid className="h-[17px] w-[17px]" strokeWidth={1.9} />
                </span>
                <div className="min-w-0">
                  <p className="text-[9.5px] font-semibold uppercase tracking-[0.13em] text-[var(--ed-subtle)]">
                    Página
                  </p>
                  <h1 className="truncate text-[14px] font-semibold tracking-[-0.02em] text-[var(--ed-ink)]">
                    Página inicial
                  </h1>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <span className="inline-flex h-6 items-center rounded-full border border-[var(--ed-line)] bg-[var(--ed-panel-soft)] px-2.5 text-[10px] font-semibold text-[var(--ed-muted)]">
                  {visibleSectionCount}{" "}
                  {visibleSectionCount === 1 ? "secção" : "secções"}
                </span>
                <button
                  type="button"
                  onClick={() => setLeftPanelOpen(false)}
                  aria-label="Fechar painel"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ed-muted)] transition-colors hover:bg-[var(--ed-panel-soft)] md:hidden"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div
              className="mt-3.5 grid grid-cols-2 gap-1 rounded-xl border border-[var(--ed-line)] bg-[var(--ed-panel-soft)] p-1"
              role="tablist"
              aria-label="Painéis do editor"
            >
              {PANEL_TABS.map((tab) => {
                const Icon = tab.icon
                const active = panel === tab.id
                return (
                  <button
                    key={tab.id}
                    id={`editor-tab-${tab.id}`}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-controls={`editor-panel-${tab.id}`}
                    onClick={() => selectPanel(tab.id)}
                    className={`flex h-8 items-center justify-center gap-1.5 rounded-lg text-[11.5px] font-semibold transition-all ${
                      active
                        ? "bg-[var(--ed-panel)] text-[var(--ed-ink)] shadow-[0_1px_4px_rgba(23,33,28,0.12)]"
                        : "text-[var(--ed-muted)] hover:text-[var(--ed-ink)]"
                    }`}
                  >
                    <Icon
                      className={`h-3.5 w-3.5 ${
                        active ? "text-[var(--ed-select)]" : ""
                      }`}
                      strokeWidth={1.9}
                    />
                    {tab.label}
                  </button>
                )
              })}
            </div>
          </div>

          <div
            id={`editor-panel-${panel}`}
            role="tabpanel"
            aria-labelledby={`editor-tab-${panel}`}
            className="min-h-0 flex-1 overflow-hidden"
          >
            {panel === "sections" ? (
              selectedSection ? (
                <SectionSettingsPanel
                  selected={selectedSection}
                  settings={settings}
                  sections={sections}
                  onChange={onSettingsChange}
                  onSectionsChange={onSectionsChange}
                  onClose={() => setSelectedSection(null)}
                />
              ) : (
                <StructurePanel
                  settings={settings}
                  sections={sections}
                  selectedSection={selectedSection}
                  onSelect={setSelectedSection}
                  onToggleAnnouncement={handleToggleAnnouncement}
                  onToggleEditorial={handleToggleEditorial}
                  onAddNavLink={handleAddNavLink}
                />
              )
            ) : (
              <ThemeSettingsPanel
                settings={settings}
                themeName={themeName}
                onChange={onSettingsChange}
              />
            )}
          </div>

          <div className="flex h-11 shrink-0 items-center gap-3 border-t border-[var(--ed-line)] bg-[var(--ed-panel)] px-4">
            <span className="inline-flex items-center gap-2 text-[11px] font-medium text-[var(--ed-muted)]">
              <span
                className={`h-2 w-2 rounded-full ${
                  isSaving
                    ? "animate-pulse bg-[var(--ed-warning)]"
                    : isDirty
                      ? "bg-[var(--ed-warning)]"
                      : "bg-[var(--ed-brand)]"
                }`}
              />
              {isSaving
                ? "A guardar alterações…"
                : isDirty
                  ? "Alterações por guardar"
                  : "Tudo guardado"}
            </span>
          </div>
        </aside>

        <main className="editor-canvas relative flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="flex h-[54px] shrink-0 items-center justify-between gap-3 px-4 sm:px-5">
            <div className="flex min-w-0 items-center gap-2">
              <span className="relative flex h-2 w-2 shrink-0">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--ed-select)] opacity-30" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[var(--ed-select)]" />
              </span>
              <span className="truncate text-[11.5px] font-semibold text-[var(--ed-ink)]">
                Pré-visualização em direto
              </span>
              <span className="hidden truncate text-[11px] text-[var(--ed-muted)] lg:inline">
                · Clique num elemento para personalizar
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                aria-pressed={alignmentAssistant}
                title="Assistente de alinhamento"
                onClick={() => setAlignmentAssistant((value) => !value)}
                className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-[11px] font-semibold transition-colors ${
                  alignmentAssistant
                    ? "border-[#cfdcff] bg-[var(--ed-select-soft)] text-[var(--ed-select)]"
                    : "border-[var(--ed-line)] bg-[var(--ed-panel)] text-[var(--ed-ink-soft)] hover:bg-[var(--ed-panel-soft)]"
                }`}
              >
                <Ruler className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">Alinhamento</span>
              </button>

              <div
                className="flex shrink-0 items-center rounded-xl border border-[var(--ed-line)] bg-[var(--ed-panel)] p-1 shadow-[0_1px_2px_rgba(23,33,28,0.04)]"
                role="group"
                aria-label="Pré-visualizar em"
              >
              <button
                type="button"
                aria-label="Pré-visualizar em computador"
                aria-pressed={viewport === "desktop"}
                title="Computador"
                onClick={() => setViewport("desktop")}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-semibold transition-all ${
                  viewport === "desktop"
                    ? "bg-[var(--ed-ink)] text-white"
                    : "text-[var(--ed-muted)] hover:text-[var(--ed-ink)]"
                }`}
              >
                <Monitor className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Computador</span>
              </button>
              <button
                type="button"
                aria-label="Pré-visualizar em telemóvel"
                aria-pressed={viewport === "mobile"}
                title="Telemóvel"
                onClick={() => setViewport("mobile")}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-semibold transition-all ${
                  viewport === "mobile"
                    ? "bg-[var(--ed-ink)] text-white"
                    : "text-[var(--ed-muted)] hover:text-[var(--ed-ink)]"
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Telemóvel</span>
              </button>
              </div>
            </div>
          </div>

          <div className="min-h-0 flex-1 px-3 pb-4 sm:px-5 sm:pb-5">
            {viewport === "desktop" ? (
              <div className="mx-auto flex h-full w-full max-w-[1240px] flex-col overflow-hidden rounded-[18px] border border-[var(--ed-line-strong)] bg-[var(--ed-panel)] shadow-[0_34px_70px_-38px_rgba(23,33,28,0.55)]">
                <div className="flex h-10 shrink-0 items-center gap-3 border-b border-[var(--ed-line)] bg-[#f6f7f5] px-4">
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#d9dfd9]" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#d9dfd9]" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#d9dfd9]" />
                  </div>
                  <div className="mx-auto flex h-7 min-w-0 max-w-[360px] flex-1 items-center justify-center gap-1.5 rounded-full border border-[var(--ed-line)] bg-white px-3 text-[10.5px] font-medium text-[var(--ed-muted)]">
                    <Lock className="h-2.5 w-2.5 shrink-0" />
                    <span className="truncate">{store.slug}.myshop.ao</span>
                  </div>
                  <span className="hidden shrink-0 items-center gap-1.5 rounded-full border border-[var(--ed-line)] bg-white px-2.5 py-1 text-[9.5px] font-semibold text-[var(--ed-muted)] sm:inline-flex">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isDirty ? "bg-[var(--ed-warning)]" : "bg-[var(--ed-brand)]"
                      }`}
                    />
                    {isDirty ? "Rascunho" : "Publicado"}
                  </span>
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-[var(--shop-bg)]">
                  <StorefrontPreview
                    settings={settings}
                    sections={sections}
                    catalog={catalog}
                    viewport="desktop"
                    selectedSection={selectedSection}
                    selectedElement={selectedElement}
                    alignmentAssistant={alignmentAssistant}
                    editable
                    onSelectSection={openSection}
                    onSelectElement={handleSelectElement}
                    onSettingsChange={onSettingsChange}
                    onSectionsChange={onSectionsChange}
                  />
                </div>
              </div>
            ) : (
              <div className="flex h-full justify-center">
                <div className="flex h-full w-full max-w-[390px] flex-col overflow-hidden rounded-[42px] border-[8px] border-[#1a211d] bg-[var(--shop-bg)] shadow-[0_34px_70px_-34px_rgba(23,33,28,0.65)]">
                  <div
                    className="relative flex h-8 shrink-0 items-center justify-between px-5 text-[10.5px] font-semibold"
                    style={{
                      background: phoneChromeBackground,
                      color: phoneChromeForeground,
                    }}
                  >
                    <span>09:41</span>
                    <span className="absolute left-1/2 top-1/2 h-5 w-[82px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#151a17]" />
                    <span className="flex items-center gap-1">
                      <Signal className="h-3 w-3" strokeWidth={2.2} />
                      <Wifi className="h-3 w-3" strokeWidth={2.2} />
                      <BatteryFull className="h-4 w-4" strokeWidth={2} />
                    </span>
                  </div>
                  <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-[var(--shop-bg)]">
                    <StorefrontPreview
                      settings={settings}
                      sections={sections}
                      catalog={catalog}
                      viewport="mobile"
                      selectedSection={selectedSection}
                      selectedElement={selectedElement}
                      alignmentAssistant={alignmentAssistant}
                      editable
                      onSelectSection={openSection}
                      onSelectElement={handleSelectElement}
                      onSettingsChange={onSettingsChange}
                      onSectionsChange={onSectionsChange}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {alignmentAssistant && (
            <div className="pointer-events-none absolute inset-x-0 bottom-5 z-30 flex justify-center px-4">
              <div
                role="region"
                aria-label="Assistente de alinhamento"
                className="pointer-events-auto flex max-w-full flex-wrap items-center gap-2 rounded-2xl border border-[var(--ed-line)] bg-[var(--ed-panel)]/95 px-3 py-2 shadow-[0_20px_50px_-24px_rgba(23,33,28,0.55)] backdrop-blur"
              >
                <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--ed-ink)]">
                  <Ruler className="h-3.5 w-3.5 text-[var(--ed-select)]" />
                  Assistente de alinhamento
                </span>
                <span className="h-4 w-px bg-[var(--ed-line)]" />
                {selectedElementDef ? (
                  <>
                    <span className="hidden max-w-[150px] truncate text-[11px] text-[var(--ed-muted)] sm:inline">
                      {selectedElementDef.label}
                    </span>
                    <div
                      className="flex items-center rounded-lg border border-[var(--ed-line)] bg-[var(--ed-panel-soft)] p-0.5"
                      role="group"
                      aria-label="Alinhar elemento selecionado"
                    >
                      {(
                        [
                          { value: "left", label: "Esquerda", icon: AlignLeft },
                          { value: "center", label: "Centro", icon: AlignCenter },
                          { value: "right", label: "Direita", icon: AlignRight },
                        ] as const
                      ).map((option) => {
                        const Icon = option.icon
                        const active = selectedElementAlign === option.value
                        return (
                          <button
                            key={option.value}
                            type="button"
                            aria-label={`Alinhar ${option.label.toLowerCase()}`}
                            aria-pressed={active}
                            title={`Alinhar ${option.label.toLowerCase()}`}
                            onClick={() => applyElementAlign(option.value)}
                            className={`flex h-7 items-center gap-1 rounded-md px-2 text-[10.5px] font-semibold transition-colors ${
                              active
                                ? "bg-[var(--ed-select)] text-white"
                                : "text-[var(--ed-ink-soft)] hover:bg-white"
                            }`}
                          >
                            <Icon className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">{option.label}</span>
                          </button>
                        )
                      })}
                    </div>
                    <span className="hidden text-[10.5px] text-[var(--ed-muted)] lg:inline">
                      Guias ativas · ajuste fino em tempo real
                    </span>
                  </>
                ) : (
                  <span className="text-[11px] text-[var(--ed-muted)]">
                    Clique num texto, parágrafo ou botão para alinhar
                  </span>
                )}
              </div>
            </div>
          )}
        </main>

        {assistantOpen && (
          <>
            <button
              type="button"
              aria-label="Fechar assistente"
              onClick={() => setAssistantOpen(false)}
              className="absolute inset-0 z-30 bg-black/20 backdrop-blur-[1px] xl:hidden"
            />
            <aside
              aria-label="Assistente MyShop"
              className="absolute inset-y-0 right-0 z-40 flex w-[332px] max-w-[90vw] shrink-0 flex-col border-l border-[var(--ed-line)] bg-[var(--ed-panel)] shadow-[-24px_0_60px_-32px_rgba(23,33,28,0.45)] xl:static xl:z-auto xl:shadow-none"
            >
              <AssistantPanel
                settings={settings}
                sections={sections}
                selectedSection={selectedSection}
                report={report}
                onSettingsChange={onSettingsChange}
                onSectionsChange={onSectionsChange}
                onClose={() => setAssistantOpen(false)}
              />
            </aside>
          </>
        )}
      </div>
    </div>
  )
}
