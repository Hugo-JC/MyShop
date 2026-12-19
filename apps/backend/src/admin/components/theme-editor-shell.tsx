import { toast } from "@medusajs/ui"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  History,
  Layers,
  Lock,
  Monitor,
  MousePointerClick,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Redo2,
  RotateCcw,
  Save,
  Smartphone,
  Tablet,
  Upload,
} from "lucide-react"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { sdk } from "../lib/client"
import {
  STOREFRONT_BASE_URL,
  type AdminMystoreStore,
  type ThemeSettingsShape,
  type ValidationReport,
} from "../lib/design-tokens"
import {
  canRedoHistory,
  canUndoHistory,
  createHistoryState,
  isSectionStructurallyLocked,
  moveSecondarySection,
  normalizeThemeSections,
  pushHistoryState,
  redoHistoryState,
  toggleThemeSectionEnabled,
  undoHistoryState,
  type AdminThemeSection,
  type HistoryState,
} from "../lib/theme-editor-helpers"
import { ConfirmDialog } from "./shared/confirm-dialog"
import { EmptyState } from "./shared/empty-state"
import { StatusBadge } from "./shared/status-badge"
import {
  ThemeCustomizerSidebar,
  type SidebarMode,
} from "./theme-customizer-sidebar"
import {
  ThemePreviewCanvas,
  type CustomizerFocusSection,
  type CustomizerViewport,
} from "./theme-preview-canvas"
import { Button } from "./ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/select"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "./ui/tooltip"

type EditorNavMode = "structure" | "theme" | "history"
type SaveStatus = "saved" | "dirty" | "saving" | "error"

type EditorSnapshot = {
  settings: ThemeSettingsShape
  sections: AdminThemeSection[]
}

type PreviewTokenResponse = {
  store_id: string
  slug: string
  preview_token: string
  expires_in_seconds: number
}

export type ThemeEditorShellProps = {
  stores: AdminMystoreStore[]
  activeStore: AdminMystoreStore
  onChangeStore: (storeId: string) => void
  onExit: () => void
  onOpenCatalog: () => void
}

const FOCUS_TO_LABEL: Record<Exclude<CustomizerFocusSection, "all">, string> = {
  announcement: "Barra de Anúncio",
  header: "Cabeçalho",
  hero: "Hero Principal",
  catalog: "Coleções em Destaque",
  editorial: "História Editorial",
  footer: "Rodapé",
}

const SECTION_TYPE_TO_FOCUS: Record<
  AdminThemeSection["type"],
  Exclude<CustomizerFocusSection, "all">
> = {
  hero_banner: "hero",
  featured_collections: "catalog",
  brand_story: "editorial",
}

const THEME_LABELS: Record<string, string> = {
  "obsidian-noir": "Obsidian Noir",
  "sky-blue": "Sky Blue",
  "slate-minimal": "Slate Minimal",
}

function isEditableKeyboardTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    target.isContentEditable
  )
}

export const ThemeEditorShell = ({
  stores,
  activeStore,
  onChangeStore,
  onExit,
  onOpenCatalog,
}: ThemeEditorShellProps) => {
  const queryClient = useQueryClient()
  const installation = activeStore.installation

  const initialSnapshot = useMemo<EditorSnapshot | null>(() => {
    if (!installation) return null
    return {
      settings: structuredClone(installation.draft_settings_json),
      sections: normalizeThemeSections(installation.draft_sections_json),
    }
  }, [
    activeStore.id,
    installation?.theme_id,
    installation?.published_revision,
  ])

  const [history, setHistory] = useState<HistoryState<EditorSnapshot> | null>(
    () => (initialSnapshot ? createHistoryState(initialSnapshot) : null)
  )
  const [auditReport, setAuditReport] = useState<ValidationReport | null>(
    installation?.validation_report ?? null
  )
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("saved")
  const [saveError, setSaveError] = useState<string | null>(null)
  const [navMode, setNavMode] = useState<EditorNavMode>("structure")
  const [themeSubMode, setThemeSubMode] = useState<Exclude<SidebarMode, "sections">>("brand")
  const [focusSection, setFocusSection] =
    useState<CustomizerFocusSection>("hero")
  const [viewport, setViewport] = useState<CustomizerViewport>("desktop")
  const [inspectorEnabled, setInspectorEnabled] = useState(true)
  const [panelCollapsed, setPanelCollapsed] = useState(false)
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false)
  const [previewOpening, setPreviewOpening] = useState(false)
  const [publishConfirmOpen, setPublishConfirmOpen] = useState(false)
  const [rollbackTarget, setRollbackTarget] = useState<{
    id: string
    number: number
  } | null>(null)
  const [pendingLeaveAction, setPendingLeaveAction] = useState<
    { type: "exit" } | { type: "switch-store"; storeId: string } | null
  >(null)
  const [draggingSectionId, setDraggingSectionId] = useState<string | null>(null)
  const [dragOverSectionId, setDragOverSectionId] = useState<string | null>(null)
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.innerWidth >= 1024 : true
  )

  const committedRef = useRef<string>(
    initialSnapshot ? JSON.stringify(initialSnapshot) : ""
  )

  useEffect(() => {
    if (!initialSnapshot) {
      setHistory(null)
      setAuditReport(null)
      setSaveStatus("saved")
      setSaveError(null)
      committedRef.current = ""
      return
    }
    setHistory(createHistoryState(initialSnapshot))
    setAuditReport(installation?.validation_report ?? null)
    setSaveStatus("saved")
    setSaveError(null)
    committedRef.current = JSON.stringify(initialSnapshot)
  }, [initialSnapshot, installation?.validation_report])

  // Isolate editor from the underlying Medusa admin shell (sidebar becomes inert + hidden from a11y tree)
  useEffect(() => {
    const medusaRoot = document.getElementById("medusa")
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"

    const prevAriaHidden = medusaRoot?.getAttribute("aria-hidden") ?? null
    const hadInert = medusaRoot?.hasAttribute("inert") ?? false

    if (medusaRoot) {
      medusaRoot.setAttribute("aria-hidden", "true")
      medusaRoot.setAttribute("inert", "")
    }

    return () => {
      document.body.style.overflow = prevOverflow
      if (medusaRoot) {
        if (prevAriaHidden === null) {
          medusaRoot.removeAttribute("aria-hidden")
        } else {
          medusaRoot.setAttribute("aria-hidden", prevAriaHidden)
        }
        if (!hadInert) {
          medusaRoot.removeAttribute("inert")
        }
      }
    }
  }, [])

  // Track responsive breakpoint for docked vs overlay panel
  useEffect(() => {
    const onResize = () => {
      const wide = window.innerWidth >= 1024
      setIsDesktop(wide)
      if (wide) {
        setMobilePanelOpen(false)
      }
    }
    window.addEventListener("resize", onResize)
    return () => window.removeEventListener("resize", onResize)
  }, [])

  const snapshot = history?.present ?? null
  const isDirty = useMemo(() => {
    if (!snapshot) return false
    return JSON.stringify(snapshot) !== committedRef.current
  }, [snapshot])

  useEffect(() => {
    if (saveStatus === "saving") return
    if (saveStatus === "error") return
    setSaveStatus(isDirty ? "dirty" : "saved")
  }, [isDirty, saveStatus])

  // Warn before closing tab with unsaved changes
  useEffect(() => {
    if (!isDirty) return
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ""
    }
    window.addEventListener("beforeunload", handleBeforeUnload)
    return () => window.removeEventListener("beforeunload", handleBeforeUnload)
  }, [isDirty])

  const commitSnapshot = useCallback((next: EditorSnapshot) => {
    setSaveError(null)
    setSaveStatus("dirty")
    setHistory((prev) =>
      prev ? pushHistoryState(prev, next) : createHistoryState(next)
    )
  }, [])

  const handleSettingsChange = useCallback(
    (nextSettings: ThemeSettingsShape) => {
      if (!snapshot) return
      commitSnapshot({
        settings: nextSettings,
        sections: snapshot.sections,
      })
    },
    [commitSnapshot, snapshot]
  )

  const handleSectionsChange = useCallback(
    (nextSections: AdminThemeSection[]) => {
      if (!snapshot) return
      commitSnapshot({
        settings: snapshot.settings,
        sections: nextSections,
      })
    },
    [commitSnapshot, snapshot]
  )

  const handleUndo = useCallback(() => {
    setSaveError(null)
    setHistory((prev) => (prev ? undoHistoryState(prev) : prev))
  }, [])

  const handleRedo = useCallback(() => {
    setSaveError(null)
    setHistory((prev) => (prev ? redoHistoryState(prev) : prev))
  }, [])

  // Keyboard shortcuts for Undo/Redo (Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z, Ctrl/Cmd+Y)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey)) return
      if (isEditableKeyboardTarget(e.target)) return

      const key = e.key.toLowerCase()
      if (key === "z" && !e.shiftKey) {
        if (history && canUndoHistory(history)) {
          e.preventDefault()
          handleUndo()
        }
      } else if ((key === "z" && e.shiftKey) || key === "y") {
        if (history && canRedoHistory(history)) {
          e.preventDefault()
          handleRedo()
        }
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [history, handleUndo, handleRedo])

  const validateMutation = useMutation({
    mutationFn: (payload: EditorSnapshot) =>
      sdk.client.fetch<{ valid: boolean; report: ValidationReport }>(
        "/admin/mystore/themes/validate",
        {
          method: "POST",
          body: payload,
        }
      ),
    onSuccess: (res) => {
      setAuditReport(res.report)
      if (res.valid) {
        toast.success(`Validação WCAG AA aprovada (${res.report.score}%).`)
      } else {
        toast.warning("Existem verificações bloqueantes na auditoria.")
      }
    },
    onError: (err: Error) => {
      toast.error(err.message || "Falha ao validar o tema no servidor.")
    },
  })

  const saveDraftMutation = useMutation({
    mutationFn: async (payload: EditorSnapshot) => {
      setSaveStatus("saving")
      setSaveError(null)
      return sdk.client.fetch<{ report: ValidationReport }>(
        `/admin/mystore/stores/${activeStore.id}/theme/draft`,
        {
          method: "POST",
          body: payload,
        }
      )
    },
    onSuccess: (res, variables) => {
      setAuditReport(res.report)
      committedRef.current = JSON.stringify(variables)
      setSaveStatus("saved")
      setSaveError(null)
      toast.success("Rascunho guardado na base de dados.")
      queryClient.invalidateQueries({ queryKey: ["mystore-stores"] })
    },
    onError: (err: Error) => {
      const msg = err.message || "Não foi possível guardar o rascunho."
      setSaveStatus("error")
      setSaveError(msg)
      toast.error(msg)
    },
  })

  const publishMutation = useMutation({
    mutationFn: async (payload: EditorSnapshot) => {
      setSaveStatus("saving")
      setSaveError(null)
      if (JSON.stringify(payload) !== committedRef.current) {
        await sdk.client.fetch(
          `/admin/mystore/stores/${activeStore.id}/theme/draft`,
          {
            method: "POST",
            body: payload,
          }
        )
        committedRef.current = JSON.stringify(payload)
      }
      return sdk.client.fetch<{
        publication: { publication_number: number }
        report: ValidationReport
      }>(`/admin/mystore/stores/${activeStore.id}/theme/publish`, {
        method: "POST",
      })
    },
    onSuccess: (res) => {
      setAuditReport(res.report)
      setSaveStatus("saved")
      setSaveError(null)
      setPublishConfirmOpen(false)
      toast.success(
        `Tema publicado com sucesso (Revisão #${res.publication.publication_number}).`
      )
      queryClient.invalidateQueries({ queryKey: ["mystore-stores"] })
      queryClient.invalidateQueries({ queryKey: ["mystore-admin-overview"] })
    },
    onError: (err: Error) => {
      const msg = err.message || "Falha ao publicar o tema."
      setSaveStatus("error")
      setSaveError(msg)
      setPublishConfirmOpen(false)
      toast.error(msg)
    },
  })

  const rollbackMutation = useMutation({
    mutationFn: (publicationId: string) =>
      sdk.client.fetch(
        `/admin/mystore/stores/${activeStore.id}/theme/rollback`,
        {
          method: "POST",
          body: { publication_id: publicationId },
        }
      ),
    onSuccess: () => {
      setRollbackTarget(null)
      toast.success("Revisão restaurada e publicada.")
      queryClient.invalidateQueries({ queryKey: ["mystore-stores"] })
    },
    onError: (err: Error) => {
      toast.error(err.message || "Falha ao restaurar a revisão.")
    },
  })

  const handleOpenExternalPreview = async () => {
    setPreviewOpening(true)
    const country = activeStore.default_country_code || "ao"
    const fallbackUrl = `${STOREFRONT_BASE_URL}/${activeStore.slug}/${country}`
    try {
      const res = await sdk.client.fetch<PreviewTokenResponse>(
        `/admin/mystore/stores/${activeStore.id}/preview-token`,
        { method: "POST" }
      )
      const signedUrl = `${fallbackUrl}?preview=draft&preview_token=${encodeURIComponent(res.preview_token)}`
      window.open(signedUrl, "_blank", "noopener,noreferrer")
    } catch {
      toast.warning(
        "Token de preview temporário indisponível. A abrir a montra publicada."
      )
      window.open(fallbackUrl, "_blank", "noopener,noreferrer")
    } finally {
      setPreviewOpening(false)
    }
  }

  const requestLeave = (
    action: { type: "exit" } | { type: "switch-store"; storeId: string }
  ) => {
    if (!isDirty) {
      if (action.type === "exit") {
        onExit()
      } else {
        onChangeStore(action.storeId)
      }
      return
    }
    setPendingLeaveAction(action)
  }

  const executeLeaveAction = (
    action: { type: "exit" } | { type: "switch-store"; storeId: string }
  ) => {
    setPendingLeaveAction(null)
    if (action.type === "exit") {
      onExit()
    } else {
      onChangeStore(action.storeId)
    }
  }

  const handleSaveAndLeave = async () => {
    if (!snapshot || !pendingLeaveAction) return
    const action = pendingLeaveAction
    try {
      await saveDraftMutation.mutateAsync(snapshot)
      executeLeaveAction(action)
    } catch {
      // Keep user in editor when save fails
    }
  }

  const handleSelectSection = (sec: Exclude<CustomizerFocusSection, "all">) => {
    setNavMode("structure")
    setFocusSection(sec)
    if (!isDesktop) {
      setMobilePanelOpen(true)
    }
  }

  const handleDropSecondarySection = (targetId: string) => {
    if (!snapshot || !draggingSectionId || draggingSectionId === targetId) {
      setDraggingSectionId(null)
      setDragOverSectionId(null)
      return
    }
    const sourceIdx = snapshot.sections.findIndex(
      (s) => s.id === draggingSectionId
    )
    const targetIdx = snapshot.sections.findIndex((s) => s.id === targetId)
    if (sourceIdx < 2 || targetIdx < 2) {
      setDraggingSectionId(null)
      setDragOverSectionId(null)
      return
    }
    const direction = targetIdx < sourceIdx ? "up" : "down"
    const nextSections = moveSecondarySection(
      snapshot.sections,
      draggingSectionId,
      direction
    )
    handleSectionsChange(nextSections)
    setDraggingSectionId(null)
    setDragOverSectionId(null)
  }

  const themeName =
    THEME_LABELS[installation?.theme_id ?? ""] ||
    installation?.theme_id ||
    "Tema"

  const canUndo = history ? canUndoHistory(history) : false
  const canRedo = history ? canRedoHistory(history) : false
  const activeBusy = saveDraftMutation.isPending || publishMutation.isPending

  const renderStatusBadge = () => {
    if (saveStatus === "saving") {
      return <StatusBadge tone="blue">A guardar...</StatusBadge>
    }
    if (saveStatus === "error") {
      return <StatusBadge tone="red">Erro ao guardar</StatusBadge>
    }
    if (saveStatus === "dirty") {
      return <StatusBadge tone="orange">Por guardar</StatusBadge>
    }
    return <StatusBadge tone="green">Guardado</StatusBadge>
  }

  const renderSectionNode = (
    id: Exclude<CustomizerFocusSection, "all">,
    label: string,
    opts?: {
      locked?: boolean
      visible?: boolean
      onToggleVisible?: () => void
      sectionObj?: AdminThemeSection
      sectionIdx?: number
      totalSections?: number
    }
  ) => {
    const selected = navMode === "structure" && focusSection === id
    const isDraggable =
      Boolean(opts?.sectionObj && !opts.locked && (opts.sectionIdx ?? 0) >= 2)
    const isDropTarget =
      Boolean(opts?.sectionObj && dragOverSectionId === opts.sectionObj.id)

    return (
      <div
        key={id}
        draggable={isDraggable}
        onDragStart={() => {
          if (isDraggable && opts?.sectionObj) {
            setDraggingSectionId(opts.sectionObj.id)
          }
        }}
        onDragOver={(e) => {
          if (isDraggable && opts?.sectionObj) {
            e.preventDefault()
            setDragOverSectionId(opts.sectionObj.id)
          }
        }}
        onDragLeave={() => {
          if (opts?.sectionObj && dragOverSectionId === opts.sectionObj.id) {
            setDragOverSectionId(null)
          }
        }}
        onDrop={(e) => {
          if (isDraggable && opts?.sectionObj) {
            e.preventDefault()
            handleDropSecondarySection(opts.sectionObj.id)
          }
        }}
        onDragEnd={() => {
          setDraggingSectionId(null)
          setDragOverSectionId(null)
        }}
        className={`group flex items-center justify-between gap-1.5 rounded-[8px] px-2.5 py-2 text-[13px] transition-colors duration-150 ${
          selected
            ? "bg-[var(--myshop-surface-selected)] text-[var(--fg-interactive)] font-medium"
            : "text-[var(--fg-base)] hover:bg-[var(--bg-subtle-hover)]"
        } ${isDropTarget ? "ring-2 ring-[var(--border-interactive)]" : ""}`}
      >
        <button
          type="button"
          onClick={() => setFocusSection(id)}
          className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
        >
          <span className="truncate">{label}</span>
          {opts?.locked && (
            <span
              title="Posição estrutural protegida"
              className="text-[var(--fg-muted)] shrink-0"
            >
              <Lock className="h-3 w-3" />
            </span>
          )}
          {opts?.visible === false && (
            <span className="text-[11px] text-[var(--fg-muted)] shrink-0">
              Oculta
            </span>
          )}
        </button>

        <div className="flex items-center gap-0.5 shrink-0">
          {isDraggable && opts?.sectionObj && snapshot && (
            <>
              <button
                type="button"
                aria-label={`Mover ${label} para cima`}
                disabled={(opts.sectionIdx ?? 0) <= 2}
                onClick={() =>
                  handleSectionsChange(
                    moveSecondarySection(
                      snapshot.sections,
                      opts.sectionObj!.id,
                      "up"
                    )
                  )
                }
                className="inline-flex h-6 w-6 items-center justify-center rounded-[5px] text-[var(--fg-muted)] hover:bg-[var(--bg-base)] hover:text-[var(--fg-base)] disabled:opacity-30 cursor-pointer"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label={`Mover ${label} para baixo`}
                disabled={
                  (opts.sectionIdx ?? 0) >= (opts.totalSections ?? 0) - 1
                }
                onClick={() =>
                  handleSectionsChange(
                    moveSecondarySection(
                      snapshot.sections,
                      opts.sectionObj!.id,
                      "down"
                    )
                  )
                }
                className="inline-flex h-6 w-6 items-center justify-center rounded-[5px] text-[var(--fg-muted)] hover:bg-[var(--bg-base)] hover:text-[var(--fg-base)] disabled:opacity-30 cursor-pointer"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
            </>
          )}

          {opts?.onToggleVisible && (
            <button
              type="button"
              aria-label={
                opts.visible ? `Ocultar ${label}` : `Mostrar ${label}`
              }
              title={opts.visible ? "Ocultar secção" : "Mostrar secção"}
              onClick={opts.onToggleVisible}
              className="inline-flex h-6 w-6 items-center justify-center rounded-[5px] text-[var(--fg-muted)] hover:bg-[var(--bg-base)] hover:text-[var(--fg-base)] cursor-pointer"
            >
              {opts.visible ? (
                <Eye className="h-3.5 w-3.5" />
              ) : (
                <EyeOff className="h-3.5 w-3.5" />
              )}
            </button>
          )}
        </div>
      </div>
    )
  }

  const sidebarContent = snapshot ? (
    <div className="flex h-full min-h-0 flex-col bg-[var(--bg-base)]">
      {navMode === "structure" && (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          {/* Structure Tree */}
          <div className="border-b border-[var(--border-base)] p-3 space-y-3">
            <div>
              <p className="px-2 pb-1.5 text-[11.5px] font-medium text-[var(--fg-muted)]">
                Cabeçalho global
              </p>
              <div className="space-y-0.5">
                {renderSectionNode("announcement", "Barra de anúncio", {
                  visible: snapshot.settings.announcement.enabled,
                  onToggleVisible: () =>
                    handleSettingsChange({
                      ...snapshot.settings,
                      announcement: {
                        ...snapshot.settings.announcement,
                        enabled: !snapshot.settings.announcement.enabled,
                      },
                    }),
                })}
                {renderSectionNode("header", "Cabeçalho")}
              </div>
            </div>

            <div>
              <p className="px-2 pb-1.5 text-[11.5px] font-medium text-[var(--fg-muted)]">
                Modelo: Página inicial
              </p>
              <div className="space-y-0.5">
                {snapshot.sections.map((section, idx) => {
                  const mappedFocus = SECTION_TYPE_TO_FOCUS[section.type]
                  const locked = isSectionStructurallyLocked(section.type)
                  return renderSectionNode(
                    mappedFocus,
                    FOCUS_TO_LABEL[mappedFocus],
                    {
                      locked,
                      visible: section.enabled,
                      sectionObj: section,
                      sectionIdx: idx,
                      totalSections: snapshot.sections.length,
                      onToggleVisible: locked
                        ? undefined
                        : () =>
                            handleSectionsChange(
                              toggleThemeSectionEnabled(
                                snapshot.sections,
                                section.id,
                                !section.enabled
                              )
                            ),
                    }
                  )
                })}
              </div>
            </div>

            <div>
              <p className="px-2 pb-1.5 text-[11.5px] font-medium text-[var(--fg-muted)]">
                Rodapé global
              </p>
              <div className="space-y-0.5">
                {renderSectionNode("footer", "Rodapé")}
              </div>
            </div>
          </div>

          {/* Selected Section Settings */}
          <div className="flex-1">
            <div className="flex items-center justify-between border-b border-[var(--border-base)] bg-[var(--myshop-surface-subtle)] px-4 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-[13px] font-semibold text-[var(--fg-base)]">
                  {focusSection === "all"
                    ? "Selecione uma secção"
                    : FOCUS_TO_LABEL[focusSection]}
                </p>
                <p className="text-[11.5px] text-[var(--fg-muted)]">
                  Definições da secção selecionada
                </p>
              </div>
            </div>

            <ThemeCustomizerSidebar
              mode="sections"
              onModeChange={() => undefined}
              focusSection={focusSection}
              onFocusSectionChange={setFocusSection}
              settings={snapshot.settings}
              sections={snapshot.sections}
              onChange={handleSettingsChange}
              onSectionsChange={handleSectionsChange}
              storeSlug={activeStore.slug}
              auditReport={auditReport}
              revalidating={validateMutation.isPending}
              onRevalidate={() => validateMutation.mutate(snapshot)}
              headerHidden
              sectionListHidden
            />
          </div>
        </div>
      )}

      {navMode === "theme" && (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          <div className="border-b border-[var(--border-base)] bg-[var(--myshop-surface-subtle)] px-4 py-3">
            <p className="text-[13.5px] font-semibold text-[var(--fg-base)]">
              Definições globais do tema
            </p>
            <p className="mt-0.5 text-[12px] text-[var(--fg-subtle)]">
              Alterações aqui aplicam-se a toda a loja {activeStore.name}.
            </p>
            <div className="mt-2.5 flex items-center gap-1">
              <button
                type="button"
                onClick={() => setThemeSubMode("brand")}
                className={`rounded-[7px] px-2.5 py-1 text-[12.5px] font-medium transition-colors cursor-pointer ${
                  themeSubMode === "brand"
                    ? "bg-[var(--myshop-surface-selected)] text-[var(--fg-interactive)]"
                    : "text-[var(--fg-subtle)] hover:bg-[var(--bg-subtle-hover)]"
                }`}
              >
                Marca & Tipografia
              </button>
              <button
                type="button"
                onClick={() => setThemeSubMode("palette")}
                className={`rounded-[7px] px-2.5 py-1 text-[12.5px] font-medium transition-colors cursor-pointer ${
                  themeSubMode === "palette"
                    ? "bg-[var(--myshop-surface-selected)] text-[var(--fg-interactive)]"
                    : "text-[var(--fg-subtle)] hover:bg-[var(--bg-subtle-hover)]"
                }`}
              >
                Cores & WCAG
              </button>
            </div>
          </div>

          <ThemeCustomizerSidebar
            mode={themeSubMode}
            onModeChange={(next) => {
              if (next === "brand" || next === "palette") {
                setThemeSubMode(next)
              }
            }}
            focusSection={focusSection}
            onFocusSectionChange={setFocusSection}
            settings={snapshot.settings}
            sections={snapshot.sections}
            onChange={handleSettingsChange}
            onSectionsChange={handleSectionsChange}
            storeSlug={activeStore.slug}
            auditReport={auditReport}
            revalidating={validateMutation.isPending}
            onRevalidate={() => validateMutation.mutate(snapshot)}
            headerHidden
          />
        </div>
      )}

      {navMode === "history" && (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          <div className="border-b border-[var(--border-base)] bg-[var(--myshop-surface-subtle)] px-4 py-3">
            <p className="text-[13.5px] font-semibold text-[var(--fg-base)]">
              Histórico de publicações
            </p>
            <p className="mt-0.5 text-[12px] text-[var(--fg-subtle)]">
              Undo/Redo aplica-se apenas à sessão atual. Abaixo estão as revisões persistidas.
            </p>
          </div>

          {activeStore.publications?.length ? (
            <div className="divide-y divide-[var(--border-base)]">
              {activeStore.publications.map((pub) => (
                <div
                  key={pub.id}
                  className="flex items-start justify-between gap-3 px-4 py-3.5"
                >
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-[var(--fg-base)] tabular-nums">
                      Revisão #{pub.publication_number}
                    </p>
                    <p className="text-[12px] text-[var(--fg-subtle)]">
                      {THEME_LABELS[pub.theme_id] || pub.theme_id}
                    </p>
                    <p className="mt-0.5 text-[11.5px] text-[var(--fg-muted)] tabular-nums">
                      Por {pub.published_by} ·{" "}
                      {new Date(pub.published_at).toLocaleString("pt-AO")}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={rollbackMutation.isPending}
                    onClick={() =>
                      setRollbackTarget({
                        id: pub.id,
                        number: pub.publication_number,
                      })
                    }
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Restaurar
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<History className="h-5 w-5" />}
              title="Sem revisões publicadas"
              description="Quando publicar alterações, cada revisão ficará registada aqui."
            />
          )}
        </div>
      )}
    </div>
  ) : null

  const editorUi = (
    <TooltipProvider delayDuration={250}>
      <div
        data-myshop-theme-editor="true"
        role="application"
        aria-label={`Editor de Tema — ${themeName}`}
        className="fixed inset-0 z-[100] flex h-screen w-screen flex-col overflow-hidden bg-[var(--myshop-admin-bg)] text-[var(--fg-base)]"
      >
        {/* Dedicated Compact Top Toolbar (52px) */}
        <header className="flex h-[52px] shrink-0 items-center justify-between gap-2 border-b border-[var(--border-base)] bg-[var(--bg-base)] px-3">
          {/* Left: Back + Theme / Store */}
          <div className="flex min-w-0 items-center gap-2">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => requestLeave({ type: "exit" })}
                  className="shrink-0 px-2"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span className="hidden sm:inline">Voltar aos temas</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent>Regressar à gestão de temas</TooltipContent>
            </Tooltip>

            <span className="h-5 w-px bg-[var(--border-base)] shrink-0" />

            <div className="flex min-w-0 items-center gap-2">
              <span className="truncate text-[13.5px] font-semibold text-[var(--fg-base)]">
                {themeName}
              </span>
              {stores.length > 1 ? (
                <Select
                  value={activeStore.id}
                  onValueChange={(value) => {
                    if (value !== activeStore.id) {
                      requestLeave({ type: "switch-store", storeId: value })
                    }
                  }}
                >
                  <SelectTrigger className="h-7 w-[140px] text-[12px] hidden md:flex">
                    <SelectValue placeholder="Loja" />
                  </SelectTrigger>
                  <SelectContent>
                    {stores.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <span className="hidden md:inline truncate text-[12px] text-[var(--fg-muted)]">
                  · {activeStore.name}
                </span>
              )}
            </div>
          </div>

          {/* Center: Template + Viewport + Inspector + Undo/Redo */}
          <div className="hidden lg:flex items-center gap-2">
            <div
              className="inline-flex h-8 items-center rounded-[8px] border border-[var(--border-base)] bg-[var(--myshop-surface-subtle)] px-2.5 text-[12px] font-medium text-[var(--fg-base)]"
              title="Template suportado pelo Theme Engine atual"
            >
              Página: Início
            </div>

            <div
              role="group"
              aria-label="Viewport de pré-visualização"
              className="flex items-center gap-0.5 rounded-[8px] border border-[var(--border-base)] bg-[var(--myshop-surface-subtle)] p-0.5"
            >
              {(
                [
                  { id: "desktop", label: "Desktop", Icon: Monitor },
                  { id: "tablet", label: "Tablet", Icon: Tablet },
                  { id: "mobile", label: "Telemóvel", Icon: Smartphone },
                ] as const
              ).map(({ id, label, Icon }) => (
                <Tooltip key={id}>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      aria-label={`Pré-visualização ${label}`}
                      aria-pressed={viewport === id}
                      onClick={() => setViewport(id)}
                      className={`inline-flex h-7 w-8 items-center justify-center rounded-[6px] transition-colors cursor-pointer ${
                        viewport === id
                          ? "bg-[var(--bg-base)] text-[var(--fg-interactive)] shadow-xs"
                          : "text-[var(--fg-subtle)] hover:text-[var(--fg-base)]"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>{label}</TooltipContent>
                </Tooltip>
              ))}
            </div>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="icon"
                  variant={inspectorEnabled ? "secondary" : "ghost"}
                  aria-label="Alternar inspetor de pré-visualização"
                  aria-pressed={inspectorEnabled}
                  onClick={() => setInspectorEnabled((v) => !v)}
                  className={
                    inspectorEnabled
                      ? "border-[var(--myshop-brand-border)] bg-[var(--myshop-surface-selected)] text-[var(--fg-interactive)]"
                      : ""
                  }
                >
                  <MousePointerClick className="h-3.5 w-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                {inspectorEnabled
                  ? "Inspetor ativo: clique numa secção para editar"
                  : "Ativar inspetor de secções"}
              </TooltipContent>
            </Tooltip>

            <div className="flex items-center gap-0.5">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Desfazer (Ctrl+Z)"
                    disabled={!canUndo}
                    onClick={handleUndo}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Desfazer (sessão · Ctrl+Z)</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Refazer (Ctrl+Shift+Z)"
                    disabled={!canRedo}
                    onClick={handleRedo}
                  >
                    <Redo2 className="h-3.5 w-3.5" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Refazer (sessão · Ctrl+Shift+Z)</TooltipContent>
              </Tooltip>
            </div>
          </div>

          {/* Right: Status + Preview + Save + Publish */}
          <div className="flex shrink-0 items-center gap-2">
            <div className="hidden xl:block">{renderStatusBadge()}</div>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="Abrir pré-visualização externa"
                  disabled={previewOpening}
                  onClick={handleOpenExternalPreview}
                >
                  <ExternalLink className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Pré-visualizar rascunho na montra</TooltipContent>
            </Tooltip>

            <Button
              size="sm"
              variant="secondary"
              disabled={!snapshot || activeBusy || !isDirty}
              loading={saveDraftMutation.isPending}
              onClick={() => snapshot && saveDraftMutation.mutate(snapshot)}
            >
              <Save className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Guardar</span>
            </Button>

            <Button
              size="sm"
              variant="primary"
              disabled={!snapshot || activeBusy}
              loading={publishMutation.isPending}
              onClick={() => setPublishConfirmOpen(true)}
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Publicar</span>
            </Button>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={
                    isDesktop
                      ? panelCollapsed
                        ? "Expandir painel lateral"
                        : "Recolher painel lateral"
                      : "Abrir/fechar painel de edição"
                  }
                  onClick={() => {
                    if (isDesktop) {
                      setPanelCollapsed((v) => !v)
                    } else {
                      setMobilePanelOpen((v) => !v)
                    }
                  }}
                >
                  {isDesktop ? (
                    panelCollapsed ? (
                      <PanelLeftOpen className="h-4 w-4" />
                    ) : (
                      <PanelLeftClose className="h-4 w-4" />
                    )
                  ) : (
                    <Layers className="h-4 w-4" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent>Alternar painel</TooltipContent>
            </Tooltip>
          </div>
        </header>

        {/* Save error banner with retry */}
        {saveError && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--tag-red-border)] bg-[var(--tag-red-bg)] px-4 py-2 text-[13px] text-[var(--tag-red-text)]">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{saveError}</span>
            </div>
            {snapshot && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => saveDraftMutation.mutate(snapshot)}
              >
                Tentar novamente
              </Button>
            )}
          </div>
        )}

        {/* Mobile/Tablet quick toolbar */}
        <div className="flex lg:hidden items-center justify-between gap-2 border-b border-[var(--border-base)] bg-[var(--bg-base)] px-3 py-1.5">
          <div className="flex items-center gap-1">
            {renderStatusBadge()}
          </div>
          <div className="flex items-center gap-1">
            {(
              [
                { id: "desktop", label: "Desktop", Icon: Monitor },
                { id: "tablet", label: "Tablet", Icon: Tablet },
                { id: "mobile", label: "Telemóvel", Icon: Smartphone },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                aria-label={label}
                onClick={() => setViewport(id)}
                className={`inline-flex h-7 w-7 items-center justify-center rounded-[6px] cursor-pointer ${
                  viewport === id
                    ? "bg-[var(--myshop-surface-selected)] text-[var(--fg-interactive)]"
                    : "text-[var(--fg-subtle)]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
              </button>
            ))}
            <button
              type="button"
              aria-label="Desfazer"
              disabled={!canUndo}
              onClick={handleUndo}
              className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] text-[var(--fg-subtle)] disabled:opacity-35 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-label="Refazer"
              disabled={!canRedo}
              onClick={handleRedo}
              className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] text-[var(--fg-subtle)] disabled:opacity-35 cursor-pointer"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Main Editor Workspace */}
        {!snapshot ? (
          <div className="flex flex-1 items-center justify-center p-6">
            <EmptyState
              icon={<Layers className="h-5 w-5" />}
              title="Tema indisponível para esta loja"
              description="Instale um tema no catálogo para começar a personalizar a loja."
              actionLabel="Ir para o catálogo"
              onAction={onOpenCatalog}
            />
          </div>
        ) : (
          <div className="relative flex min-h-0 flex-1 overflow-hidden">
            {/* Compact Icon Rail (Desktop) */}
            <nav
              aria-label="Navegação do editor de tema"
              className="hidden lg:flex w-[56px] shrink-0 flex-col items-center gap-1.5 border-r border-[var(--border-base)] bg-[var(--bg-base)] py-3"
            >
              {(
                [
                  { id: "structure", label: "Estrutura", Icon: Layers },
                  { id: "theme", label: "Tema", Icon: Palette },
                  { id: "history", label: "Histórico", Icon: History },
                ] as const
              ).map(({ id, label, Icon }) => {
                const active = navMode === id && !panelCollapsed
                return (
                  <Tooltip key={id}>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        aria-label={label}
                        aria-pressed={active}
                        onClick={() => {
                          setNavMode(id)
                          setPanelCollapsed(false)
                        }}
                        className={`flex h-10 w-10 items-center justify-center rounded-[8px] transition-colors cursor-pointer ${
                          active
                            ? "bg-[var(--myshop-surface-selected)] text-[var(--fg-interactive)]"
                            : "text-[var(--fg-subtle)] hover:bg-[var(--bg-subtle-hover)] hover:text-[var(--fg-base)]"
                        }`}
                      >
                        <Icon className="h-[18px] w-[18px]" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="right">{label}</TooltipContent>
                  </Tooltip>
                )
              })}
            </nav>

            {/* Docked Editor Side Panel (Desktop) */}
            {isDesktop && !panelCollapsed && (
              <aside className="flex w-[348px] shrink-0 flex-col overflow-hidden border-r border-[var(--border-base)] bg-[var(--bg-base)]">
                {sidebarContent}
              </aside>
            )}

            {/* Mobile/Tablet Overlay Drawer Panel */}
            {!isDesktop && mobilePanelOpen && (
              <div className="fixed inset-0 top-[92px] z-[120] flex">
                <div className="flex w-full max-w-[360px] flex-col border-r border-[var(--border-base)] bg-[var(--bg-base)] shadow-[var(--elevation-flyout)]">
                  <div className="flex items-center gap-1 border-b border-[var(--border-base)] px-3 py-2">
                    {(
                      [
                        { id: "structure", label: "Estrutura" },
                        { id: "theme", label: "Tema" },
                        { id: "history", label: "Histórico" },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setNavMode(item.id)}
                        className={`rounded-[7px] px-2.5 py-1 text-[12.5px] font-medium cursor-pointer ${
                          navMode === item.id
                            ? "bg-[var(--myshop-surface-selected)] text-[var(--fg-interactive)]"
                            : "text-[var(--fg-subtle)]"
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                    <Button
                      size="sm"
                      variant="ghost"
                      className="ml-auto"
                      onClick={() => setMobilePanelOpen(false)}
                    >
                      Fechar
                    </Button>
                  </div>
                  <div className="min-h-0 flex-1 overflow-hidden">
                    {sidebarContent}
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Fechar painel"
                  className="flex-1 bg-black/30 cursor-pointer"
                  onClick={() => setMobilePanelOpen(false)}
                />
              </div>
            )}

            {/* Central Isolated Preview Canvas */}
            <main className="flex min-w-0 flex-1 flex-col overflow-auto bg-[var(--myshop-admin-bg)] p-4 sm:p-6">
              <div className="mx-auto mb-3 flex w-full max-w-[1040px] flex-wrap items-center justify-between gap-2 text-[12px] text-[var(--fg-muted)]">
                <span>
                  Pré-visualização isolada da loja{" "}
                  <strong className="font-medium text-[var(--fg-subtle)]">
                    {activeStore.name}
                  </strong>{" "}
                  ({inspectorEnabled ? "Modo inspeção" : "Modo navegação"})
                </span>
                <span className="tabular-nums">
                  {viewport === "desktop"
                    ? "Desktop"
                    : viewport === "tablet"
                      ? "Tablet · 768px"
                      : "Telemóvel · 390px"}
                </span>
              </div>

              <ThemePreviewCanvas
                settings={snapshot.settings}
                sections={snapshot.sections}
                focusSection={focusSection}
                viewport={viewport}
                inspectorEnabled={inspectorEnabled}
                onSelectSection={handleSelectSection}
              />
            </main>
          </div>
        )}

        {/* Unsaved Changes Guard Dialog */}
        <Dialog
          open={Boolean(pendingLeaveAction)}
          onOpenChange={(open) => {
            if (!open) setPendingLeaveAction(null)
          }}
        >
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Existem alterações por guardar</DialogTitle>
              <DialogDescription>
                Se sair agora sem guardar, as alterações feitas nesta sessão serão perdidas.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                variant="ghost"
                disabled={saveDraftMutation.isPending}
                onClick={() => setPendingLeaveAction(null)}
              >
                Continuar a editar
              </Button>
              <Button
                variant="secondary"
                disabled={saveDraftMutation.isPending}
                onClick={() =>
                  pendingLeaveAction && executeLeaveAction(pendingLeaveAction)
                }
              >
                Descartar alterações
              </Button>
              <Button
                variant="primary"
                loading={saveDraftMutation.isPending}
                onClick={handleSaveAndLeave}
              >
                <Check className="h-3.5 w-3.5" />
                Guardar e continuar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Explicit Publish Confirmation Dialog */}
        <ConfirmDialog
          open={publishConfirmOpen}
          onOpenChange={setPublishConfirmOpen}
          title={`Publicar ${themeName}?`}
          description={`As alterações serão publicadas na loja ${activeStore.name} (próxima revisão #${
            (installation?.published_revision ?? 0) + 1
          }). Os visitantes passarão a ver a nova versão.`}
          confirmLabel="Publicar tema"
          cancelLabel="Cancelar"
          loading={publishMutation.isPending}
          onConfirm={() => snapshot && publishMutation.mutate(snapshot)}
        />

        {/* Rollback Revision Confirmation Dialog */}
        <ConfirmDialog
          open={Boolean(rollbackTarget)}
          onOpenChange={(open) => {
            if (!open) setRollbackTarget(null)
          }}
          title={`Restaurar Revisão #${rollbackTarget?.number ?? ""}?`}
          description="O rascunho atual e a loja pública serão atualizados para esta versão publicada anteriormente."
          confirmLabel="Restaurar revisão"
          cancelLabel="Cancelar"
          loading={rollbackMutation.isPending}
          onConfirm={() =>
            rollbackTarget && rollbackMutation.mutate(rollbackTarget.id)
          }
        />
      </div>
    </TooltipProvider>
  )

  return typeof document !== "undefined"
    ? createPortal(editorUi, document.body)
    : editorUi
}
