import { toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  AlertCircle,
  ArrowDown,
  Check,
  ArrowUp,
  DragHandle,
  ExitEditor,
  ExternalLink,
  Eye,
  EyeOff,
  GridView,
  History,
  Home,
  Image as ImageIcon,
  LayoutBottom,
  LayoutSection,
  LayoutTop,
  Layers,
  Lock,
  Magnet,
  Megaphone,
  Monitor,
  MoreHorizontal,
  MousePointerClick,
  PanelLeftClose,
  PanelLeftOpen,
  Redo2,
  RotateCcw,
  Settings,
  Smartphone,
  Tablet,
  TextBlock,
  Undo2,
  X,
} from "./icons"
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { adminApi } from "../lib/admin-api"
import { sdk } from "../lib/client"
import type { EditableElementKey } from "../lib/theme-elements"
import { formatAoa } from "../lib/utils"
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
import { ThemeCustomizerSidebar } from "./theme-customizer-sidebar"
import {
  ThemePreviewCanvas,
  type CustomizerFocusSection,
  type CustomizerViewport,
  type PreviewCatalog,
} from "./theme-preview-canvas"
import { Button } from "./ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu"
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
  announcement: "Barra de anúncios",
  header: "Cabeçalho",
  hero: "Hero",
  catalog: "Coleções em destaque",
  editorial: "História da marca",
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

const SECTION_ICON: Record<
  Exclude<CustomizerFocusSection, "all">,
  typeof Megaphone
> = {
  announcement: Megaphone,
  header: LayoutTop,
  hero: ImageIcon,
  catalog: GridView,
  editorial: TextBlock,
  footer: LayoutBottom,
}

const THEME_LABELS: Record<string, string> = {
  "obsidian-noir": "Obsidian Noir",
  "sky-blue": "Sky Blue",
  "slate-minimal": "Slate Minimal",
}

const ALIGN_ASSIST_KEY = "myshop_theme_editor_align_assist"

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
    const [focusSection, setFocusSection] =
    useState<CustomizerFocusSection>("hero")
  const [viewport, setViewport] = useState<CustomizerViewport>("desktop")
  const [inspectorEnabled, setInspectorEnabled] = useState(true)
  const [selectedElement, setSelectedElement] = useState<EditableElementKey | null>(null)
  const [alignmentAssistant, setAlignmentAssistant] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(ALIGN_ASSIST_KEY) !== "0"
    } catch {
      return true
    }
  })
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

  // Real catalogue of the store being edited, so the preview shows what
  // visitors see (same products, photos and AOA prices).
  const productsQuery = useQuery({
    queryKey: ["theme-editor-preview-products", activeStore.id, activeStore.sales_channel_id ?? null],
    queryFn: () =>
      adminApi.listProducts({
        salesChannelId: activeStore.sales_channel_id ?? null,
        limit: 24,
      }),
    staleTime: 60_000,
    retry: 1,
  })

  const previewCatalog = useMemo<PreviewCatalog>(() => {
    const published = (productsQuery.data?.products ?? []).filter(
      (p) => p.status === "published"
    )
    const collections = Array.from(
      new Set(
        published
          .map((p) => p.collection_title ?? "")
          .filter((t): t is string => Boolean(t))
      )
    )
    return {
      loading: productsQuery.isLoading,
      failed: productsQuery.isError,
      collections,
      products: published.map((p) => {
        const sale =
          typeof p.compare_at_aoa === "number" && p.compare_at_aoa > p.price_aoa
        return {
          id: p.id,
          title: p.title,
          eyebrow: p.collection_title || p.product_type || p.vendor || "",
          image: p.thumbnail,
          price: p.price_aoa > 0 ? formatAoa(p.price_aoa) : "",
          originalPrice: sale ? formatAoa(p.compare_at_aoa as number) : null,
          isSale: sale,
        }
      }),
    }
  }, [productsQuery.data, productsQuery.isLoading, productsQuery.isError])

  const handleEditBoth = useCallback(
    (next: EditorSnapshot) => {
      commitSnapshot(next)
    },
    [commitSnapshot]
  )

  // Element selection follows the section open in the panel.
  useEffect(() => {
    setSelectedElement((cur) =>
      cur && (focusSection === "all" || cur.split(".")[0] !== focusSection)
        ? null
        : cur
    )
  }, [focusSection])

  const toggleAlignmentAssistant = () => {
    setAlignmentAssistant((v) => {
      const next = !v
      try {
        window.localStorage.setItem(ALIGN_ASSIST_KEY, next ? "1" : "0")
      } catch {
        // storage unavailable
      }
      return next
    })
  }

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
    setSelectedElement((cur) => (cur && cur.split(".")[0] !== sec ? null : cur))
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

  const statusLabel =
    saveStatus === "saving"
      ? "A guardar…"
      : saveStatus === "error"
        ? "Erro ao guardar"
        : saveStatus === "dirty"
          ? "Alterações por guardar"
          : "Tudo guardado"

  const focusedSection =
    focusSection === "all" || !snapshot
      ? null
      : snapshot.sections.find((s) => SECTION_TYPE_TO_FOCUS[s.type] === focusSection) ?? null
  const focusedSectionIdx = focusedSection && snapshot ? snapshot.sections.indexOf(focusedSection) : -1
  const focusedMovable =
    Boolean(focusedSection && !isSectionStructurallyLocked(focusedSection.type) && focusedSectionIdx >= 2)
  const focusedToggle: null | { visible: boolean; toggle: () => void } = !snapshot
    ? null
    : focusSection === "announcement"
      ? {
          visible: snapshot.settings.announcement.enabled,
          toggle: () =>
            handleSettingsChange({
              ...snapshot.settings,
              announcement: {
                ...snapshot.settings.announcement,
                enabled: !snapshot.settings.announcement.enabled,
              },
            }),
        }
      : focusedSection && !isSectionStructurallyLocked(focusedSection.type)
        ? {
            visible: focusedSection.enabled,
            toggle: () =>
              handleSectionsChange(
                toggleThemeSectionEnabled(snapshot.sections, focusedSection.id, !focusedSection.enabled)
              ),
          }
        : null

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
    const isDraggable = Boolean(opts?.sectionObj && !opts.locked && (opts.sectionIdx ?? 0) >= 2)
    const isDropTarget = Boolean(opts?.sectionObj && dragOverSectionId === opts.sectionObj.id)
    const Icon = SECTION_ICON[id]

    return (
      <div
        key={id}
        draggable={isDraggable}
        onDragStart={() => {
          if (isDraggable && opts?.sectionObj) setDraggingSectionId(opts.sectionObj.id)
        }}
        onDragOver={(e) => {
          if (isDraggable && opts?.sectionObj) {
            e.preventDefault()
            setDragOverSectionId(opts.sectionObj.id)
          }
        }}
        onDragLeave={() => {
          if (opts?.sectionObj && dragOverSectionId === opts.sectionObj.id) setDragOverSectionId(null)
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
        className="te-tree__node"
        data-selected={selected || undefined}
        data-hidden={opts?.visible === false || undefined}
        data-drop={isDropTarget || undefined}
      >
        <button
          type="button"
          onClick={() => setFocusSection(id)}
          className="te-tree__main"
          aria-current={selected ? "true" : undefined}
        >
          {isDraggable ? (
            <span className="te-tree__icon te-tree__icon--drag" aria-hidden="true">
              <Icon width={16} height={16} className="te-tree__glyph" />
              <DragHandle width={16} height={16} className="te-tree__grip" />
            </span>
          ) : (
            <span className="te-tree__icon" aria-hidden="true">
              <Icon width={16} height={16} />
            </span>
          )}
          <span className="te-tree__label">{label}</span>
          {opts?.locked && (
            <span className="te-tree__lock" title="Posição estrutural protegida">
              <Lock width={13} height={13} />
            </span>
          )}
        </button>

        <div className="te-tree__actions">
          {isDraggable && opts?.sectionObj && snapshot && (
            <>
              <button
                type="button"
                className="te-tree__action"
                aria-label={`Mover ${label} para cima`}
                title="Mover para cima"
                disabled={(opts.sectionIdx ?? 0) <= 2}
                onClick={() => handleSectionsChange(moveSecondarySection(snapshot.sections, opts.sectionObj!.id, "up"))}
              >
                <ArrowUp width={14} height={14} />
              </button>
              <button
                type="button"
                className="te-tree__action"
                aria-label={`Mover ${label} para baixo`}
                title="Mover para baixo"
                disabled={(opts.sectionIdx ?? 0) >= (opts.totalSections ?? 0) - 1}
                onClick={() => handleSectionsChange(moveSecondarySection(snapshot.sections, opts.sectionObj!.id, "down"))}
              >
                <ArrowDown width={14} height={14} />
              </button>
            </>
          )}
          {opts?.onToggleVisible && (
            <button
              type="button"
              className="te-tree__action te-tree__action--eye"
              aria-label={opts.visible ? `Ocultar ${label}` : `Mostrar ${label}`}
              title={opts.visible ? "Ocultar secção" : "Mostrar secção"}
              onClick={opts.onToggleVisible}
            >
              {opts.visible ? <Eye width={15} height={15} /> : <EyeOff width={15} height={15} />}
            </button>
          )}
        </div>
      </div>
    )
  }

  const panelIconButton = (label: string, onClick: () => void, children: ReactNode) => (
    <Tooltip>
      <TooltipTrigger asChild>
        <button type="button" className="te-icon-btn" aria-label={label} onClick={onClick}>
          {children}
        </button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )

  const sidebarContent = snapshot ? (
    <>
      {navMode === "structure" && (
        <>
          <section className="te-card te-card--tree" aria-label="Estrutura da página">
            <header className="te-card__head">
              <h2 className="te-card__title">Página inicial</h2>
            </header>
            <div className="te-card__scroll te-tree">
              <p className="te-tree__group">Cabeçalho</p>
              {renderSectionNode("announcement", "Barra de anúncios", {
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

              <p className="te-tree__group">Modelo</p>
              {snapshot.sections.map((section, idx) => {
                const mappedFocus = SECTION_TYPE_TO_FOCUS[section.type]
                const locked = isSectionStructurallyLocked(section.type)
                return renderSectionNode(mappedFocus, FOCUS_TO_LABEL[mappedFocus], {
                  locked,
                  visible: section.enabled,
                  sectionObj: section,
                  sectionIdx: idx,
                  totalSections: snapshot.sections.length,
                  onToggleVisible: locked
                    ? undefined
                    : () =>
                        handleSectionsChange(
                          toggleThemeSectionEnabled(snapshot.sections, section.id, !section.enabled)
                        ),
                })
              })}

              <p className="te-tree__group">Rodapé</p>
              {renderSectionNode("footer", "Rodapé")}
            </div>
          </section>

          <section className="te-card te-card--settings" aria-label="Definições da secção">
            {focusSection === "all" ? (
              <div className="te-empty">
                <span className="te-empty__icon" aria-hidden="true">
                  <MousePointerClick width={22} height={22} />
                </span>
                <p className="te-empty__title">Selecione uma secção</p>
                <p className="te-empty__text">
                  Escolha uma secção na lista ou clique diretamente na pré-visualização para a editar.
                </p>
              </div>
            ) : (
              <>
                <header className="te-card__head">
                  <span className="te-card__head-icon" aria-hidden="true">
                    {(() => {
                      const Icon = SECTION_ICON[focusSection]
                      return <Icon width={18} height={18} />
                    })()}
                  </span>
                  <h2 className="te-card__title">{FOCUS_TO_LABEL[focusSection]}</h2>
                  <div className="te-card__actions">
                    {(focusedToggle || focusedMovable) && (
                      <DropdownMenu>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <DropdownMenuTrigger asChild>
                              <button type="button" className="te-icon-btn" aria-label="Mais ações da secção">
                                <MoreHorizontal width={18} height={18} />
                              </button>
                            </DropdownMenuTrigger>
                          </TooltipTrigger>
                          <TooltipContent>Mais ações</TooltipContent>
                        </Tooltip>
                        <DropdownMenuContent align="end" className="te-menu">
                          {focusedMovable && focusedSection && (
                            <>
                              <DropdownMenuItem
                                disabled={focusedSectionIdx <= 2}
                                onSelect={() => handleSectionsChange(moveSecondarySection(snapshot.sections, focusedSection.id, "up"))}
                              >
                                <ArrowUp width={16} height={16} />
                                Mover para cima
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                disabled={focusedSectionIdx >= snapshot.sections.length - 1}
                                onSelect={() => handleSectionsChange(moveSecondarySection(snapshot.sections, focusedSection.id, "down"))}
                              >
                                <ArrowDown width={16} height={16} />
                                Mover para baixo
                              </DropdownMenuItem>
                            </>
                          )}
                          {focusedToggle && (
                            <DropdownMenuItem onSelect={focusedToggle.toggle}>
                              {focusedToggle.visible ? <EyeOff width={16} height={16} /> : <Eye width={16} height={16} />}
                              {focusedToggle.visible ? "Ocultar secção" : "Mostrar secção"}
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                    {panelIconButton("Fechar definições", () => setFocusSection("all"), <X width={18} height={18} />)}
                  </div>
                </header>
                <div className="te-card__scroll">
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
              </>
            )}
          </section>
        </>
      )}

      {navMode === "theme" && (
        <section className="te-card te-card--fill" aria-label="Configurações do tema">
          <header className="te-card__head">
            <h2 className="te-card__title">Configurações do tema</h2>
          </header>
          <div className="te-card__scroll">
            <ThemeCustomizerSidebar
              mode="theme"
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
            />
          </div>
        </section>
      )}

      {navMode === "history" && (
        <section className="te-card te-card--fill" aria-label="Histórico de publicações">
          <header className="te-card__head">
            <h2 className="te-card__title">Histórico</h2>
          </header>
          <div className="te-card__scroll">
            <p className="te-card__intro">
              Desfazer e refazer aplicam-se só a esta sessão. Aqui estão as versões publicadas.
            </p>
            {activeStore.publications?.length ? (
              <ul className="te-history">
                {activeStore.publications.map((pub, i) => (
                  <li key={pub.id} className="te-history__item">
                    <span className="te-history__dot" data-current={i === 0 || undefined} aria-hidden="true" />
                    <div className="te-history__body">
                      <p className="te-history__title">
                        Revisão #{pub.publication_number}
                        {i === 0 && <span className="te-badge te-badge--live">Atual</span>}
                      </p>
                      <p className="te-history__meta">
                        {THEME_LABELS[pub.theme_id] || pub.theme_id} · {pub.published_by}
                      </p>
                      <p className="te-history__meta">{new Date(pub.published_at).toLocaleString("pt-AO")}</p>
                    </div>
                    <button
                      type="button"
                      className="te-btn te-btn--secondary te-btn--sm"
                      disabled={rollbackMutation.isPending}
                      onClick={() => setRollbackTarget({ id: pub.id, number: pub.publication_number })}
                    >
                      <RotateCcw width={14} height={14} />
                      Restaurar
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                icon={<History className="h-5 w-5" />}
                title="Sem revisões publicadas"
                description="Quando publicar alterações, cada revisão ficará registada aqui."
              />
            )}
          </div>
        </section>
      )}
    </>
  ) : null

  const NAV_ITEMS = [
    { id: "structure", label: "Secções", Icon: LayoutSection },
    { id: "theme", label: "Configurações do tema", Icon: Settings },
    { id: "history", label: "Histórico", Icon: History },
  ] as const

  const VIEWPORTS = [
    { id: "desktop", label: "Computador", Icon: Monitor },
    { id: "tablet", label: "Tablet", Icon: Tablet },
    { id: "mobile", label: "Telemóvel", Icon: Smartphone },
  ] as const

  const editorUi = (
    <TooltipProvider delayDuration={250}>
      <div
        data-myshop-theme-editor="true"
        role="application"
        aria-label={`Editor de Tema — ${themeName}`}
        className="te-root"
      >
        <header className="te-topbar">
          <div className="te-topbar__left">
            {panelIconButton("Sair do editor", () => requestLeave({ type: "exit" }), <ExitEditor width={18} height={18} />)}
            {NAV_ITEMS.map(({ id, label, Icon }) => {
              const active = navMode === id && (isDesktop ? !panelCollapsed : mobilePanelOpen)
              return (
                <Tooltip key={id}>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      className="te-icon-btn"
                      aria-label={label}
                      aria-pressed={active}
                      onClick={() => {
                        if (active) {
                          if (isDesktop) setPanelCollapsed(true)
                          else setMobilePanelOpen(false)
                          return
                        }
                        setNavMode(id)
                        if (isDesktop) setPanelCollapsed(false)
                        else setMobilePanelOpen(true)
                      }}
                    >
                      <Icon width={18} height={18} />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>{label}</TooltipContent>
                </Tooltip>
              )
            })}
          </div>

          <div className="te-topbar__center">
            <span className="te-topbar__theme">
              <GridView width={16} height={16} aria-hidden="true" />
              <span className="te-topbar__theme-name">{themeName}</span>
              <span className="te-badge te-badge--live">Ativo</span>
            </span>
            {stores.length > 1 ? (
              <Select
                value={activeStore.id}
                onValueChange={(value) => {
                  if (value !== activeStore.id) requestLeave({ type: "switch-store", storeId: value })
                }}
              >
                <SelectTrigger className="te-chip-select" aria-label="Loja">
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
            ) : null}
            <span className="te-topbar__page" title="Modelo em edição">
              <Home width={16} height={16} aria-hidden="true" />
              Página inicial
            </span>
          </div>

          <div className="te-topbar__right">
            <span className="te-save-state" data-state={saveStatus} role="status" aria-live="polite">
              <span className="te-save-state__dot" aria-hidden="true" />
              {statusLabel}
            </span>

            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  className="te-icon-btn te-icon-btn--toggle"
                  aria-label="Inspetor de secções"
                  aria-pressed={inspectorEnabled}
                  onClick={() => {
                    setInspectorEnabled((v) => !v)
                    setSelectedElement(null)
                  }}
                >
                  <MousePointerClick width={18} height={18} />
                </button>
              </TooltipTrigger>
              <TooltipContent>
                {inspectorEnabled ? "Modo de edição ativo: clique numa secção ou num texto" : "Ativar modo de edição visual"}
              </TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  className="te-icon-btn te-icon-btn--toggle"
                  aria-label="Assistente de alinhamento"
                  aria-pressed={alignmentAssistant}
                  disabled={!inspectorEnabled}
                  onClick={toggleAlignmentAssistant}
                >
                  <Magnet width={18} height={18} />
                </button>
              </TooltipTrigger>
              <TooltipContent>
                {alignmentAssistant ? "Assistente de alinhamento ligado" : "Ligar assistente de alinhamento"}
              </TooltipContent>
            </Tooltip>

            <div className="te-viewports" role="group" aria-label="Tamanho da pré-visualização">
              {VIEWPORTS.map(({ id, label, Icon }) => (
                <Tooltip key={id}>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      className="te-icon-btn"
                      aria-label={label}
                      aria-pressed={viewport === id}
                      onClick={() => setViewport(id)}
                    >
                      <Icon width={18} height={18} />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>{label}</TooltipContent>
                </Tooltip>
              ))}
            </div>

            <div className="te-topbar__history">
              <Tooltip>
                <TooltipTrigger asChild>
                  <button type="button" className="te-icon-btn te-icon-btn--round" aria-label="Desfazer" disabled={!canUndo} onClick={handleUndo}>
                    <Undo2 width={17} height={17} />
                  </button>
                </TooltipTrigger>
                <TooltipContent>Desfazer (Ctrl+Z)</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button type="button" className="te-icon-btn te-icon-btn--round" aria-label="Refazer" disabled={!canRedo} onClick={handleRedo}>
                    <Redo2 width={17} height={17} />
                  </button>
                </TooltipTrigger>
                <TooltipContent>Refazer (Ctrl+Shift+Z)</TooltipContent>
              </Tooltip>
            </div>

            <DropdownMenu>
              <Tooltip>
                <TooltipTrigger asChild>
                  <DropdownMenuTrigger asChild>
                    <button type="button" className="te-icon-btn te-icon-btn--round" aria-label="Mais opções">
                      <MoreHorizontal width={18} height={18} />
                    </button>
                  </DropdownMenuTrigger>
                </TooltipTrigger>
                <TooltipContent>Mais opções</TooltipContent>
              </Tooltip>
              <DropdownMenuContent align="end" className="te-menu">
                <DropdownMenuItem disabled={previewOpening} onSelect={() => void handleOpenExternalPreview()}>
                  <ExternalLink width={16} height={16} />
                  Pré-visualizar na montra
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => {
                    setNavMode("history")
                    if (isDesktop) setPanelCollapsed(false)
                    else setMobilePanelOpen(true)
                  }}
                >
                  <History width={16} height={16} />
                  Histórico de publicações
                </DropdownMenuItem>
                {isDesktop && (
                  <DropdownMenuItem onSelect={() => setPanelCollapsed((v) => !v)}>
                    {panelCollapsed ? <PanelLeftOpen width={16} height={16} /> : <PanelLeftClose width={16} height={16} />}
                    {panelCollapsed ? "Mostrar painel" : "Ocultar painel"}
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>

            <button
              type="button"
              className="te-btn te-btn--secondary"
              disabled={!snapshot || activeBusy || !isDirty}
              onClick={() => snapshot && saveDraftMutation.mutate(snapshot)}
            >
              {saveDraftMutation.isPending ? "A guardar…" : "Guardar"}
            </button>
            <button
              type="button"
              className="te-btn te-btn--primary"
              disabled={!snapshot || activeBusy}
              onClick={() => setPublishConfirmOpen(true)}
            >
              {publishMutation.isPending ? "A publicar…" : "Publicar"}
            </button>
          </div>
        </header>

        {saveError && (
          <div className="te-banner te-banner--error" role="alert">
            <AlertCircle width={16} height={16} aria-hidden="true" />
            <span>{saveError}</span>
            {snapshot && (
              <button type="button" className="te-btn te-btn--secondary te-btn--sm" onClick={() => saveDraftMutation.mutate(snapshot)}>
                Tentar novamente
              </button>
            )}
          </div>
        )}

        {!snapshot ? (
          <div className="te-workspace te-workspace--empty">
            <div className="te-card te-card--center">
              <EmptyState
                icon={<Layers className="h-5 w-5" />}
                title="Tema indisponível para esta loja"
                description="Instale um tema no catálogo para começar a personalizar a loja."
                actionLabel="Ir para o catálogo"
                onAction={onOpenCatalog}
              />
            </div>
          </div>
        ) : (
          <div className="te-workspace">
            {isDesktop && !panelCollapsed && <aside className="te-sidebar">{sidebarContent}</aside>}

            {!isDesktop && mobilePanelOpen && (
              <div className="te-drawer">
                <aside className="te-sidebar te-sidebar--drawer">{sidebarContent}</aside>
                <button type="button" aria-label="Fechar painel" className="te-drawer__backdrop" onClick={() => setMobilePanelOpen(false)} />
              </div>
            )}

            <main className="te-preview" data-viewport={viewport} aria-label="Pré-visualização da loja">
              <div className="te-preview__scroll">
                <ThemePreviewCanvas
                  settings={snapshot.settings}
                  sections={snapshot.sections}
                  focusSection={focusSection}
                  viewport={viewport}
                  inspectorEnabled={inspectorEnabled}
                  onSelectSection={handleSelectSection}
                  selectedElement={selectedElement}
                  onSelectElement={setSelectedElement}
                  onSettingsChange={handleSettingsChange}
                  onSectionsChange={handleSectionsChange}
                  onEditBoth={handleEditBoth}
                  catalog={previewCatalog}
                  alignmentAssistant={alignmentAssistant}
                />
              </div>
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
