"use client"

import type { AdminMyshopStoreDTO } from "@lib/data/themes"
import type {
  SectionInstance,
  ThemeSettings,
  ThemeValidationReport,
} from "@lib/theme-engine/contracts"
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
  ArrowUpRight,
  Check,
  ChevronLeft,
  Eye,
  Home,
  Layers,
  Monitor,
  MoreHorizontal,
  Palette,
  PanelLeftOpen,
  Redo2,
  Save,
  Smartphone,
  Sparkles,
  Undo2,
  X,
} from "lucide-react"
import { useEffect, useRef, useState } from "react"

export type EditorPanel = "sections" | "theme"

type ThemeEditorProps = {
  store: AdminMyshopStoreDTO
  settings: ThemeSettings
  sections: SectionInstance[]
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

export default function ThemeEditor({
  store,
  settings,
  sections,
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
  const [assistantOpen, setAssistantOpen] = useState(false)
  const [leftPanelOpen, setLeftPanelOpen] = useState(Boolean(initialSection))
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (window.innerWidth < 768) setViewport("mobile")
    if (window.innerWidth >= 1280) setAssistantOpen(true)
  }, [])

  useEffect(() => {
    if (!menuOpen) return
    const onPointerDown = (event: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false)
      }
    }
    window.addEventListener("pointerdown", onPointerDown)
    return () => window.removeEventListener("pointerdown", onPointerDown)
  }, [menuOpen])

  const openSection = (section: PreviewSection) => {
    setPanel("sections")
    setSelectedSection(section)
    setLeftPanelOpen(true)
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

  const handleToggleEditorial = () => {
    const current = sections.find((section) => section.type === "brand_story")
    onSectionsChange(
      patchSection(sections, "brand_story", {
        enabled: !(current?.enabled ?? true),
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

  const showStructure = panel === "sections" && !selectedSection
  const panelTitle = showStructure
    ? "Estrutura"
    : panel === "theme"
      ? "Aparência global"
      : "Secção"

  return (
    <div
      className="theme-editor fixed inset-0 z-[240] flex flex-col overflow-hidden bg-[#F0F0F2] text-[#18181B]"
      data-testid="theme-editor"
    >
      <header className="relative z-50 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[#E7E7EA] bg-white px-2.5 sm:px-3">
        <div className="flex min-w-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onBack}
            aria-label="Voltar à loja virtual"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#3F3F46] transition-colors hover:bg-[#F4F4F5]"
          >
            <ChevronLeft className="h-[19px] w-[19px]" />
          </button>

          <div
            className="flex items-center rounded-xl bg-[#F3F3F5] p-0.5"
            role="tablist"
            aria-label="Painéis do editor"
          >
            <button
              type="button"
              role="tab"
              aria-selected={panel === "sections"}
              aria-label="Estrutura da página"
              title="Estrutura da página"
              onClick={() => {
                setPanel("sections")
                setSelectedSection(null)
                setLeftPanelOpen(true)
              }}
              className={`flex h-8 w-9 items-center justify-center rounded-[10px] transition-all ${
                panel === "sections"
                  ? "bg-white text-[#18181B] shadow-[0_1px_3px_rgba(16,24,40,0.14)]"
                  : "text-[#71717A] hover:text-[#27272A]"
              }`}
            >
              <Layers className="h-4 w-4" />
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={panel === "theme"}
              aria-label="Configurações do tema"
              title="Configurações do tema"
              onClick={() => {
                setPanel("theme")
                setLeftPanelOpen(true)
              }}
              className={`flex h-8 w-9 items-center justify-center rounded-[10px] transition-all ${
                panel === "theme"
                  ? "bg-white text-[#18181B] shadow-[0_1px_3px_rgba(16,24,40,0.14)]"
                  : "text-[#71717A] hover:text-[#27272A]"
              }`}
            >
              <Palette className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setLeftPanelOpen(true)}
            className="flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-[11.5px] font-semibold text-[#3F3F46] transition-colors hover:bg-[#F4F4F5] md:hidden"
            aria-label={`Abrir painel: ${panelTitle}`}
          >
            <PanelLeftOpen className="h-4 w-4" />
            Editar
          </button>

          <div className="ml-1 hidden min-w-0 items-center gap-2 xl:flex">
            <span className="max-w-[160px] truncate text-[12px] font-medium text-[#52525B]">
              {store.name}
            </span>
            <span className="h-4 w-px bg-[#E4E4E8]" />
          </div>
        </div>

        <div className="pointer-events-none absolute left-1/2 hidden -translate-x-1/2 items-center gap-2 lg:flex">
          <span className="pointer-events-auto inline-flex items-center gap-2 rounded-full px-2 py-1 text-[12.5px] font-semibold text-[#18181B]">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#F3F0FF] text-[#6D4AFF]">
              <Palette className="h-3.5 w-3.5" />
            </span>
            <span className="max-w-[150px] truncate">{themeName}</span>
          </span>
          <span className="inline-flex h-5 items-center rounded-md bg-[#DCFCE7] px-2 text-[9.5px] font-semibold uppercase tracking-[0.06em] text-[#166534]">
            Ativo
          </span>
          <span className="h-4 w-px bg-[#E4E4E8]" />
          <button
            type="button"
            onClick={() => {
              setPanel("sections")
              setSelectedSection(null)
            }}
            className="pointer-events-auto inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[12px] font-medium text-[#3F3F46] transition-colors hover:bg-[#F4F4F5]"
          >
            <Home className="h-3.5 w-3.5" />
            Página inicial
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          <div
            className="hidden items-center rounded-xl bg-[#F3F3F5] p-0.5 sm:flex"
            role="group"
            aria-label="Pré-visualizar em"
          >
            <button
              type="button"
              aria-label="Pré-visualizar em computador"
              aria-pressed={viewport === "desktop"}
              title="Computador"
              onClick={() => setViewport("desktop")}
              className={`flex h-8 w-8 items-center justify-center rounded-[10px] transition-all ${
                viewport === "desktop"
                  ? "bg-white text-[#18181B] shadow-[0_1px_3px_rgba(16,24,40,0.14)]"
                  : "text-[#8A8A94] hover:text-[#3F3F46]"
              }`}
            >
              <Monitor className="h-[15px] w-[15px]" />
            </button>
            <button
              type="button"
              aria-label="Pré-visualizar em telemóvel"
              aria-pressed={viewport === "mobile"}
              title="Telemóvel"
              onClick={() => setViewport("mobile")}
              className={`flex h-8 w-8 items-center justify-center rounded-[10px] transition-all ${
                viewport === "mobile"
                  ? "bg-white text-[#18181B] shadow-[0_1px_3px_rgba(16,24,40,0.14)]"
                  : "text-[#8A8A94] hover:text-[#3F3F46]"
              }`}
            >
              <Smartphone className="h-[15px] w-[15px]" />
            </button>
          </div>

          <button
            type="button"
            aria-label={
              assistantOpen ? "Fechar assistente" : "Abrir assistente"
            }
            aria-pressed={assistantOpen}
            title="Assistente MyShop"
            onClick={() => setAssistantOpen((value) => !value)}
            className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors ${
              assistantOpen
                ? "bg-[#F1EDFF] text-[#6D4AFF]"
                : "text-[#52525B] hover:bg-[#F4F4F5]"
            }`}
          >
            <Sparkles className="h-4 w-4" />
          </button>

          <div className="mx-0.5 hidden h-5 w-px bg-[#E4E4E8] sm:block" />

          <button
            type="button"
            aria-label="Desfazer"
            title="Desfazer (Ctrl+Z)"
            disabled={!canUndo}
            onClick={onUndo}
            className="hidden h-9 w-9 items-center justify-center rounded-xl text-[#52525B] transition-colors hover:bg-[#F4F4F5] hover:text-[#18181B] disabled:cursor-not-allowed disabled:opacity-30 sm:flex"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Refazer"
            title="Refazer (Ctrl+Shift+Z)"
            disabled={!canRedo}
            onClick={onRedo}
            className="hidden h-9 w-9 items-center justify-center rounded-xl text-[#52525B] transition-colors hover:bg-[#F4F4F5] hover:text-[#18181B] disabled:cursor-not-allowed disabled:opacity-30 sm:flex"
          >
            <Redo2 className="h-4 w-4" />
          </button>

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              aria-label="Mais opções"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((value) => !value)}
              className="flex h-9 w-9 items-center justify-center rounded-xl text-[#52525B] transition-colors hover:bg-[#F4F4F5] hover:text-[#18181B]"
            >
              <MoreHorizontal className="h-[18px] w-[18px]" />
            </button>
            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 top-11 z-50 w-60 rounded-2xl border border-[#ECECEF] bg-white p-1.5 text-[#27272A] shadow-[0_20px_55px_-18px_rgba(15,23,42,0.35)]"
              >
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
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false)
                        item.action()
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[12px] font-medium transition-colors hover:bg-[#F4F4F5]"
                    >
                      <Icon className="h-3.5 w-3.5 text-[#71717A]" />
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
            className={`ml-0.5 inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[12px] font-semibold transition-all ${
              isDirty
                ? "bg-[#18181B] text-white hover:bg-[#2A2A2E]"
                : "cursor-default bg-[#E4E4E8] text-[#71717A]"
            } disabled:opacity-80`}
          >
            {isSaving ? (
              <>
                <span className="h-3 w-3 animate-spin rounded-full border-[1.5px] border-white/[0.35] border-t-white" />
                A guardar
              </>
            ) : isDirty ? (
              <>
                <Save className="hidden h-3.5 w-3.5 sm:block" />
                Salvar
              </>
            ) : (
              <>
                <Check className="h-3.5 w-3.5" />
                Salvo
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
            className="absolute inset-0 z-30 bg-black/30 backdrop-blur-[1px] md:hidden"
          />
        )}

        <aside
          aria-label="Painel de edição"
          className={`absolute inset-y-0 left-0 z-40 flex w-[320px] max-w-[90vw] shrink-0 flex-col border-r border-[#E7E7EA] bg-white shadow-2xl transition-transform duration-200 md:static md:z-auto md:translate-x-0 md:shadow-none ${
            leftPanelOpen ? "translate-x-0" : "-translate-x-full"
          }`}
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
              onClosePanel={() => {
                setPanel("sections")
                setSelectedSection(null)
              }}
            />
          )}
        </aside>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[#EFEFF1]">
          <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4 sm:px-5 sm:py-5">
            <div
              className={`mx-auto overflow-hidden rounded-[14px] border border-[#DDDDE2] bg-white shadow-[0_18px_55px_-28px_rgba(15,23,42,0.42)] transition-[max-width] duration-300 ${
                viewport === "mobile"
                  ? "max-w-[390px]"
                  : "max-w-[1040px]"
              }`}
            >
              <StorefrontPreview
                settings={settings}
                sections={sections}
                viewport={viewport}
                selectedSection={selectedSection}
                editable
                onSelectSection={openSection}
                onAddBlock={openSection}
              />
            </div>
            <p className="mx-auto mt-3 max-w-[1040px] text-center text-[10.5px] text-[#8A8A94]">
              Clique numa secção da pré-visualização para editar. As alterações
              ainda não são visíveis na loja até guardar.
            </p>
          </div>
        </div>

        {assistantOpen && (
          <aside
            aria-label="Assistente MyShop"
            className="absolute inset-y-0 right-0 z-40 flex w-[304px] max-w-[88vw] shrink-0 flex-col border-l border-[#E7E7EA] bg-white shadow-2xl xl:static xl:z-auto xl:shadow-none"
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
        )}
      </div>
    </div>
  )
}
