"use client"

import type {
  AdminMyshopStoreDTO,
  AdminThemeReleaseDTO,
} from "@lib/data/themes"
import {
  listStudioStateAction,
  provisionTenantStoreAction,
  publishThemeAction,
  rollbackStoreThemeAction,
  saveThemeDraftAction,
  setActiveTenantCookieAction,
  switchStoreThemeAction,
} from "@lib/data/theme-actions"
import {
  connectMcpAppAction,
  disconnectMcpAppAction,
  refreshMcpStatusAction,
} from "@lib/data/apps-actions"
import {
  DEFAULT_SECTIONS,
  type SectionInstance,
  type ThemeSettings,
} from "@lib/theme-engine/contracts"
import { getRegisteredTheme } from "@lib/theme-engine/registry"
import { SKY_BLUE_DEFAULT_SETTINGS } from "@lib/theme-engine/themes/sky-blue"
import { validateMindshopTheme } from "@lib/theme-engine/validator"
import {
  getStorefrontMarketplaceMeta,
  STOREFRONT_MARKETPLACE_CATALOG,
} from "@lib/theme-marketplace"
import {
  DEFAULT_TENANT_SLUG,
} from "@lib/tenant"
import StoreAdminShell, {
  type CommandAction,
} from "@modules/theme-studio/components/admin-shell"
import AppsView from "@modules/theme-studio/components/apps/apps-view"
import ConnectMcpSheet, {
  type ConnectMcpResult,
} from "@modules/theme-studio/components/apps/connect-mcp-sheet"
import { ThemeStudioShellSkeleton } from "@modules/theme-studio/components/skeletons"
import {
  MCP_APPS,
  type ConnectedMcpApp,
  type McpAppId,
  type McpServerStatus,
} from "@modules/theme-studio/lib/mcp-apps"
import ThemeEditor, {
  type EditorPanel,
} from "@modules/theme-studio/components/editor"
import HistoryDialog from "@modules/theme-studio/components/history-dialog"
import ThemeOverview from "@modules/theme-studio/components/overview"
import type { PreviewSection } from "@modules/theme-studio/components/storefront-preview"
import StoreManagerDialog from "@modules/theme-studio/components/store-manager-dialog"
import ThemePreviewDialog from "@modules/theme-studio/components/theme-preview-dialog"
import type { StudioThemeItem } from "@modules/theme-studio/lib/types"
import {
  AlertCircle,
  BookOpen,
  Check,
  History,
  Image as ImageIcon,
  LayoutGrid,
  Megaphone,
  Palette,
  Plug,
  SlidersHorizontal,
  Sparkles,
  Store,
  Type,
} from "lucide-react"
import { useRouter } from "next/navigation"
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"

type StudioWorkbenchProps = {
  countryCode: string
  initialStores: AdminMyshopStoreDTO[]
  themes: AdminThemeReleaseDTO[]
  initialTenantSlug?: string
  initialConnectedApps: ConnectedMcpApp[]
  initialMcpStatus: McpServerStatus
  mcpUrl: string
}

type DraftState = {
  settings: ThemeSettings
  sections: SectionInstance[]
}

type HistoryState = {
  past: DraftState[]
  present: DraftState
  future: DraftState[]
}

type ToastState = {
  tone: "success" | "error" | "info"
  message: string
}

function normalizeSections(
  raw: SectionInstance[] | { items?: SectionInstance[] } | null | undefined
): SectionInstance[] {
  const list = Array.isArray(raw)
    ? raw
    : raw && typeof raw === "object" && Array.isArray(raw.items)
      ? raw.items
      : []

  return DEFAULT_SECTIONS.map((fallback) => {
    const found = list.find((section) => section?.type === fallback.type)
    if (!found) return structuredClone(fallback)
    const locked = fallback.type !== "brand_story"
    return {
      id: found.id || fallback.id,
      type: fallback.type,
      enabled: locked ? true : Boolean(found.enabled),
      settings: { ...fallback.settings, ...(found.settings ?? {}) },
    }
  })
}

function readDraft(store: AdminMyshopStoreDTO | null): DraftState | null {
  const installation = store?.installation
  if (!installation) return null
  return {
    settings: structuredClone(installation.draft_settings_json),
    sections: normalizeSections(installation.draft_sections_json),
  }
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

function replaceActiveStore(
  stores: AdminMyshopStoreDTO[],
  storeId: string,
  updater: (store: AdminMyshopStoreDTO) => AdminMyshopStoreDTO
) {
  return stores.map((store) => (store.id === storeId ? updater(store) : store))
}

export default function StudioWorkbench({
  countryCode,
  initialStores,
  themes,
  initialTenantSlug,
  initialConnectedApps = [],
  initialMcpStatus,
  mcpUrl = "/ucp/mcp",
}: StudioWorkbenchProps) {
  const router = useRouter()
  const [stores, setStores] = useState<AdminMyshopStoreDTO[]>(initialStores)
  const [selectedSlug, setSelectedSlug] = useState<string>(
    initialTenantSlug &&
      initialStores.some((store) => store.slug === initialTenantSlug)
      ? initialTenantSlug
      : initialStores[0]?.slug || DEFAULT_TENANT_SLUG
  )

  const activeStore = useMemo(
    () =>
      stores.find((store) => store.slug === selectedSlug) || stores[0] || null,
    [selectedSlug, stores]
  )
  const installation = activeStore?.installation ?? null

  const [draft, setDraft] = useState<DraftState | null>(() =>
    readDraft(activeStore)
  )
  const [history, setHistory] = useState<HistoryState | null>(() => {
    const initialDraft = readDraft(activeStore)
    return initialDraft
      ? { past: [], present: initialDraft, future: [] }
      : null
  })
  const coalesceRef = useRef<{ key: string; at: number } | null>(null)

  const [view, setView] = useState<"overview" | "editor" | "apps">("overview")
  const [connectedApps, setConnectedApps] =
    useState<ConnectedMcpApp[]>(initialConnectedApps ?? [])
  const [mcpStatus, setMcpStatus] = useState<McpServerStatus>(
    initialMcpStatus ?? {
      online: false,
      checkedAt: "",
      tools: [],
      error: "Estado do servidor MCP indisponível.",
    }
  )
  const [isCheckingMcp, setIsCheckingMcp] = useState(false)
  const [connectOpen, setConnectOpen] = useState(false)
  const [connectPresetApp, setConnectPresetApp] = useState<McpAppId | null>(null)
  const [busyAppId, setBusyAppId] = useState<McpAppId | null>(null)
  const [editorStartPanel, setEditorStartPanel] =
    useState<EditorPanel>("sections")
  const [editorStartSection, setEditorStartSection] =
    useState<PreviewSection | null>(null)
  const [auxView, setAuxView] = useState<"stores" | "history" | null>(null)
  const [auxError, setAuxError] = useState<string | null>(null)
  const [previewTheme, setPreviewTheme] = useState<StudioThemeItem | null>(
    null
  )
  const [applyingThemeId, setApplyingThemeId] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [storeBusy, setStoreBusy] = useState(false)
  const [historyBusy, setHistoryBusy] = useState(false)
  const [toast, setToast] = useState<ToastState | null>(null)
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false)
  const [portalReady, setPortalReady] = useState(false)

  const marketplaceItems = useMemo<StudioThemeItem[]>(() => {
    const fallbackSettings =
      getRegisteredTheme("sky-blue", "1.0.0")?.defaultSettings ??
      SKY_BLUE_DEFAULT_SETTINGS

    return STOREFRONT_MARKETPLACE_CATALOG.map((entry) => {
      const release = themes.find(
        (theme) => theme.theme_id === entry.theme_id
      )
      const registered = getRegisteredTheme(
        entry.theme_id,
        release?.version || entry.version
      )
      const defaultSettings =
        release?.default_settings ?? registered?.defaultSettings
      return {
        ...entry,
        name: release?.name || entry.name,
        version: release?.version || entry.version,
        description: release?.description || entry.description,
        default_settings:
          defaultSettings ?? structuredClone(fallbackSettings),
      }
    })
  }, [themes])

  const activeThemeItem = useMemo(
    () =>
      marketplaceItems.find(
        (item) => item.theme_id === installation?.theme_id
      ) ?? null,
    [installation?.theme_id, marketplaceItems]
  )

  const previewThemeName = useMemo(() => {
    if (!installation) return "Tema"
    return (
      activeThemeItem?.name ||
      getStorefrontMarketplaceMeta(installation.theme_id).name
    )
  }, [activeThemeItem?.name, installation])

  const previewSettings = useMemo<ThemeSettings>(() => {
    if (installation?.settings_json) return installation.settings_json
    return (
      activeThemeItem?.default_settings ??
      marketplaceItems[0]?.default_settings ??
      SKY_BLUE_DEFAULT_SETTINGS
    )
  }, [activeThemeItem?.default_settings, installation?.settings_json, marketplaceItems])

  const previewSections = useMemo(
    () => normalizeSections(installation?.sections_json ?? DEFAULT_SECTIONS),
    [installation?.sections_json]
  )

  const publishedKey = useMemo(() => {
    if (!installation) return ""
    return JSON.stringify({
      settings: installation.settings_json,
      sections: normalizeSections(installation.sections_json),
    })
  }, [installation])

  const draftKey = useMemo(
    () => (draft ? JSON.stringify(draft) : ""),
    [draft]
  )
  const isDirty = Boolean(draft && publishedKey && draftKey !== publishedKey)

  const liveReport = useMemo(() => {
    if (!draft) return null
    return validateMindshopTheme(draft.settings, draft.sections).report
  }, [draft])

  const syncFromStore = useCallback((store: AdminMyshopStoreDTO | null) => {
    const nextDraft = readDraft(store)
    coalesceRef.current = null
    setDraft(nextDraft)
    setHistory(
      nextDraft ? { past: [], present: nextDraft, future: [] } : null
    )
  }, [])

  useEffect(() => {
    setPortalReady(true)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [])

  useEffect(() => {
    if (!portalReady) return
    const storefrontRoot = document.querySelector<HTMLElement>("body > main")
    if (!storefrontRoot) return
    const previousAriaHidden = storefrontRoot.getAttribute("aria-hidden")
    const hadInert = storefrontRoot.hasAttribute("inert")
    storefrontRoot.setAttribute("aria-hidden", "true")
    storefrontRoot.setAttribute("inert", "")
    return () => {
      if (previousAriaHidden === null) {
        storefrontRoot.removeAttribute("aria-hidden")
      } else {
        storefrontRoot.setAttribute("aria-hidden", previousAriaHidden)
      }
      if (!hadInert) storefrontRoot.removeAttribute("inert")
    }
  }, [portalReady])

  useEffect(() => {
    if (!toast) return
    const timeout = window.setTimeout(() => setToast(null), 4200)
    return () => window.clearTimeout(timeout)
  }, [toast])

  const commitDraft = useCallback(
    (next: DraftState, coalesceKey?: string) => {
      const now = Date.now()
      const shouldCoalesce = Boolean(
        coalesceKey &&
          coalesceRef.current &&
          coalesceRef.current.key === coalesceKey &&
          now - coalesceRef.current.at < 900
      )
      coalesceRef.current = coalesceKey ? { key: coalesceKey, at: now } : null

      setDraft(next)
      setHistory((prev) => {
        if (!prev) return { past: [], present: next, future: [] }
        if (shouldCoalesce) {
          return { ...prev, present: next, future: [] }
        }
        return {
          past: [...prev.past.slice(-49), prev.present],
          present: next,
          future: [],
        }
      })
    },
    []
  )

  const handleSettingsChange = useCallback(
    (nextSettings: ThemeSettings, coalesceKey?: string) => {
      if (!draft) return
      commitDraft(
        { settings: nextSettings, sections: draft.sections },
        coalesceKey
      )
    },
    [commitDraft, draft]
  )

  const handleSectionsChange = useCallback(
    (nextSections: SectionInstance[], coalesceKey?: string) => {
      if (!draft) return
      commitDraft(
        {
          settings: draft.settings,
          sections: normalizeSections(nextSections),
        },
        coalesceKey
      )
    },
    [commitDraft, draft]
  )

  const handleUndo = useCallback(() => {
    coalesceRef.current = null
    setHistory((prev) => {
      if (!prev || prev.past.length === 0) return prev
      const previous = prev.past[prev.past.length - 1]
      setDraft(previous)
      return {
        past: prev.past.slice(0, -1),
        present: previous,
        future: [prev.present, ...prev.future],
      }
    })
  }, [])

  const handleRedo = useCallback(() => {
    coalesceRef.current = null
    setHistory((prev) => {
      if (!prev || prev.future.length === 0) return prev
      const [next, ...remaining] = prev.future
      setDraft(next)
      return {
        past: [...prev.past, prev.present],
        present: next,
        future: remaining,
      }
    })
  }, [])

  useEffect(() => {
    if (view !== "editor") return
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey)) return
      if (isEditableKeyboardTarget(event.target)) return
      const key = event.key.toLowerCase()
      if (key === "z" && !event.shiftKey) {
        if (history && history.past.length > 0) {
          event.preventDefault()
          handleUndo()
        }
      } else if ((key === "z" && event.shiftKey) || key === "y") {
        if (history && history.future.length > 0) {
          event.preventDefault()
          handleRedo()
        }
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [handleRedo, handleUndo, history, view])

  const saveDraftToServer = useCallback(async (): Promise<boolean> => {
    if (!activeStore || !draft) return false
    const res = await saveThemeDraftAction({
      storeId: activeStore.id,
      settings: draft.settings,
      sections: draft.sections,
    })
    if (!res.installation) {
      throw new Error("O servidor não devolveu o rascunho atualizado.")
    }
    const updated = res.installation
    setStores((prev) =>
      replaceActiveStore(prev, activeStore.id, (store) => ({
        ...store,
        installation: updated,
      }))
    )
    return true
  }, [activeStore, draft])

  const handleSaveAndPublish = useCallback(async (): Promise<boolean> => {
    if (!activeStore || !draft) return false
    if (liveReport && !liveReport.is_valid) {
      setToast({
        tone: "error",
        message:
          "Ainda há regras por cumprir. Veja a saúde visual no assistente antes de guardar.",
      })
      return false
    }
    setIsSaving(true)
    try {
      await saveDraftToServer()
      const res = await publishThemeAction(activeStore.id)
      if (!res.installation) {
        throw new Error("O servidor não devolveu a publicação.")
      }
      const updatedInstallation = res.installation
      setStores((prev) =>
        replaceActiveStore(prev, activeStore.id, (store) => ({
          ...store,
          installation: updatedInstallation,
          publications: [
            res.publication,
            ...(store.publications ?? []).filter(
              (publication) => publication.id !== res.publication.id
            ),
          ],
        }))
      )
      setToast({ tone: "success", message: "Alterações salvas." })
      return true
    } catch (error) {
      setToast({
        tone: "error",
        message:
          error instanceof Error
            ? error.message
            : "Não foi possível guardar as alterações.",
      })
      return false
    } finally {
      setIsSaving(false)
    }
  }, [activeStore, draft, liveReport, saveDraftToServer])

  const handleSaveDraftOnly = useCallback(async () => {
    if (!activeStore || !draft) return
    if (liveReport && !liveReport.is_valid) {
      setToast({
        tone: "error",
        message:
          "Ainda há regras por cumprir. Reveja a saúde visual antes de guardar o rascunho.",
      })
      return
    }
    setIsSaving(true)
    try {
      await saveDraftToServer()
      setToast({
        tone: "success",
        message: "Rascunho guardado. Publique quando estiver pronto.",
      })
    } catch (error) {
      setToast({
        tone: "error",
        message:
          error instanceof Error
            ? error.message
            : "Não foi possível guardar o rascunho.",
      })
    } finally {
      setIsSaving(false)
    }
  }, [activeStore, draft, liveReport, saveDraftToServer])

  const handleSelectStore = useCallback(
    (store: AdminMyshopStoreDTO) => {
      setAuxView(null)
      setAuxError(null)
      setSelectedSlug(store.slug)
      syncFromStore(store)
      setView("overview")
      setPreviewTheme(null)
      setStoreBusy(true)
      void setActiveTenantCookieAction(store.slug)
        .then(() => router.refresh())
        .catch(() => undefined)
        .finally(() => setStoreBusy(false))
    },
    [router, syncFromStore]
  )

  const handleCreateStore = useCallback(
    async (input: {
      name: string
      slug: string
      primary_domain: string
      theme_id: string
    }) => {
      setAuxError(null)
      setStoreBusy(true)
      try {
        const res = await provisionTenantStoreAction({
          ...input,
          theme_version: "1.0.0",
        })
        const fresh = await listStudioStateAction()
        const nextStores = fresh.stores ?? []
        setStores(nextStores)
        const picked =
          nextStores.find((store) => store.id === res.store.id) ??
          nextStores.find((store) => store.slug === res.store.slug) ??
          res.store
        setSelectedSlug(picked.slug)
        syncFromStore(picked)
        setAuxView(null)
        setView("overview")
        setToast({
          tone: "success",
          message: `${picked.name} criada e pronta para personalizar.`,
        })
        router.refresh()
      } catch (error) {
        setAuxError(
          error instanceof Error
            ? error.message
            : "Não foi possível criar a loja."
        )
      } finally {
        setStoreBusy(false)
      }
    },
    [router, syncFromStore]
  )

  const handleSwitchTheme = useCallback(
    async (item: StudioThemeItem) => {
      if (!activeStore) return
      const storeId = activeStore.id
      setPreviewTheme(null)
      setApplyingThemeId(item.theme_id)
      try {
        await switchStoreThemeAction({
          storeId,
          theme_id: item.theme_id,
          theme_version: item.version,
          publish_immediately: true,
        })
        const fresh = await listStudioStateAction()
        const nextStores = fresh.stores ?? []
        setStores(nextStores)
        const picked =
          nextStores.find((store) => store.id === storeId) ?? nextStores[0]
        if (picked) {
          setSelectedSlug(picked.slug)
          syncFromStore(picked)
        }
        setToast({
          tone: "success",
          message: `Tema ${item.name} aplicado a ${activeStore.name}.`,
        })
        router.refresh()
      } catch (error) {
        setToast({
          tone: "error",
          message:
            error instanceof Error
              ? error.message
              : "Não foi possível aplicar o tema.",
        })
      } finally {
        setApplyingThemeId(null)
      }
    },
    [activeStore, router, syncFromStore]
  )

  const handleRollback = useCallback(
    async (publicationId: string) => {
      if (!activeStore) return
      const storeId = activeStore.id
      setAuxError(null)
      setHistoryBusy(true)
      try {
        await rollbackStoreThemeAction({
          storeId,
          publication_id: publicationId,
        })
        const fresh = await listStudioStateAction()
        const nextStores = fresh.stores ?? []
        setStores(nextStores)
        const picked =
          nextStores.find((store) => store.id === storeId) ?? nextStores[0]
        if (picked) {
          setSelectedSlug(picked.slug)
          syncFromStore(picked)
        }
        setAuxView(null)
        setToast({
          tone: "success",
          message: "Versão restaurada e publicada com sucesso.",
        })
        router.refresh()
      } catch (error) {
        setAuxError(
          error instanceof Error
            ? error.message
            : "Não foi possível restaurar a versão."
        )
      } finally {
        setHistoryBusy(false)
      }
    },
    [activeStore, router, syncFromStore]
  )

  const openEditor = useCallback(
    (panel: EditorPanel = "sections", section: PreviewSection | null = null) => {
      if (!activeStore?.installation) {
        setToast({
          tone: "info",
          message: "Escolha primeiro um tema para esta loja.",
        })
        return
      }
      setEditorStartPanel(panel)
      setEditorStartSection(section)
      setPreviewTheme(null)
      setAuxView(null)
      setView("editor")
    },
    [activeStore?.installation]
  )

  const handlePreviewLive = useCallback(() => {
    if (!activeStore) return
    window.open(
      `/${activeStore.slug}/${countryCode}`,
      "_blank",
      "noopener,noreferrer"
    )
  }, [activeStore, countryCode])

  const handlePreviewDraft = useCallback(() => {
    if (!activeStore) return
    window.open(
      `/${activeStore.slug}/${countryCode}?preview=draft`,
      "_blank",
      "noopener,noreferrer"
    )
  }, [activeStore, countryCode])

  const scrollMainToTop = useCallback(() => {
    document
      .querySelector<HTMLElement>(".theme-admin-shell main")
      ?.scrollTo({ top: 0, behavior: "smooth" })
  }, [])

  const scrollToCatalog = useCallback(() => {
    document.getElementById("theme-catalog")?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    })
  }, [])

  const handleOpenApps = useCallback(() => {
    setAuxView(null)
    setAuxError(null)
    setView("apps")
    requestAnimationFrame(() => scrollMainToTop())
  }, [scrollMainToTop])

  const openConnectMcp = useCallback((appId?: McpAppId) => {
    setConnectPresetApp(appId ?? null)
    setConnectOpen(true)
  }, [])

  const handleRefreshMcp = useCallback(async (): Promise<McpServerStatus> => {
    setIsCheckingMcp(true)
    try {
      const next = await refreshMcpStatusAction()
      setMcpStatus(next)
      setToast(
        next.online
          ? {
              tone: "success",
              message: `Servidor MCP online · ${next.tools.length} ferramentas.`,
            }
          : {
              tone: "error",
              message: "O servidor MCP não respondeu. Tente novamente.",
            }
      )
      return next
    } catch {
      const fallback: McpServerStatus = {
        online: false,
        checkedAt: new Date().toISOString(),
        tools: [],
        error: "Não foi possível verificar o servidor MCP.",
      }
      setMcpStatus(fallback)
      setToast({ tone: "error", message: fallback.error ?? "Falha ao verificar." })
      return fallback
    } finally {
      setIsCheckingMcp(false)
    }
  }, [])

  const handleConnectApp = useCallback(
    async (appId: McpAppId): Promise<ConnectMcpResult> => {
      setBusyAppId(appId)
      try {
        const res = await connectMcpAppAction(appId)
        if (!res.ok) {
          if (res.status) setMcpStatus(res.status)
          return { ok: false, error: res.error }
        }
        setConnectedApps(res.apps)
        setMcpStatus(res.status)
        const app = MCP_APPS.find((item) => item.id === appId)
        setToast({
          tone: "success",
          message: `${app?.name ?? "Aplicativo"} ligado à loja.`,
        })
        return { ok: true }
      } catch {
        return {
          ok: false,
          error: "Não foi possível ligar o aplicativo. Tente novamente.",
        }
      } finally {
        setBusyAppId(null)
      }
    },
    []
  )

  const handleDisconnectApp = useCallback(async (appId: McpAppId) => {
    setBusyAppId(appId)
    try {
      const res = await disconnectMcpAppAction(appId)
      if (!res.ok) {
        setToast({ tone: "error", message: res.error })
        return
      }
      setConnectedApps(res.apps)
      const app = MCP_APPS.find((item) => item.id === appId)
      setToast({
        tone: "info",
        message: `${app?.name ?? "Aplicativo"} desligado da loja.`,
      })
    } catch {
      setToast({
        tone: "error",
        message: "Não foi possível desligar o aplicativo.",
      })
    } finally {
      setBusyAppId(null)
    }
  }, [])

  const handleBackFromEditor = useCallback(() => {
    if (isDirty) {
      setLeaveConfirmOpen(true)
      return
    }
    setView("overview")
  }, [isDirty])

  const discardAndLeave = useCallback(() => {
    syncFromStore(activeStore)
    setLeaveConfirmOpen(false)
    setView("overview")
  }, [activeStore, syncFromStore])

  const saveAndLeave = useCallback(async () => {
    const ok = await handleSaveAndPublish()
    if (ok) {
      setLeaveConfirmOpen(false)
      setView("overview")
    }
  }, [handleSaveAndPublish])

  const commands = useMemo<CommandAction[]>(() => {
    const list: CommandAction[] = [
      {
        id: "nav-home",
        label: "Ir para Loja virtual",
        group: "Navegar",
        icon: LayoutGrid,
        keywords: "inicio overview",
        onSelect: scrollMainToTop,
      },
      {
        id: "nav-catalog",
        label: "Ver catálogo de temas",
        group: "Navegar",
        icon: Palette,
        keywords: "descobrir temas adicionar",
        onSelect: scrollToCatalog,
      },
      {
        id: "nav-stores",
        label: "Gerir lojas",
        group: "Navegar",
        icon: Store,
        keywords: "lojas trocar criar",
        onSelect: () => {
          setAuxError(null)
          setAuxView("stores")
        },
      },
      {
        id: "nav-history",
        label: "Histórico de publicações",
        group: "Navegar",
        icon: History,
        keywords: "revisoes restaurar",
        onSelect: () => {
          setAuxError(null)
          setAuxView("history")
        },
      },
      {
        id: "nav-apps",
        label: "Abrir aplicativos e IA",
        group: "Navegar",
        icon: Plug,
        keywords: "apps aplicativos mcp ia conectar",
        onSelect: handleOpenApps,
      },
      {
        id: "nav-connect-mcp",
        label: "Conectar MCP",
        group: "Aplicativos",
        icon: Plug,
        keywords: "mcp servidor ligar aplicativo conector",
        onSelect: () => openConnectMcp(),
      },
    ]

    for (const app of MCP_APPS) {
      const linked = connectedApps.some((item) => item.appId === app.id)
      list.push({
        id: `mcp-app-${app.id}`,
        label: linked ? `${app.name} · ver ligação` : `Ligar ${app.name} por MCP`,
        group: "Aplicativos",
        icon: Plug,
        keywords: `mcp ${app.id} ${app.name.toLowerCase()}`,
        onSelect: () => openConnectMcp(app.id),
      })
    }

    if (activeStore?.installation) {
      list.push(
        {
          id: "edit-open",
          label: "Abrir editor de tema",
          group: "Personalizar",
          icon: SlidersHorizontal,
          keywords: "editar estrutura",
          onSelect: () => openEditor("sections"),
        },
        {
          id: "edit-theme",
          label: "Personalizar cores e tipografia",
          group: "Personalizar",
          icon: Sparkles,
          keywords: "paleta aparencia estilo",
          onSelect: () => openEditor("theme"),
        },
        {
          id: "edit-hero",
          label: "Editar conteúdo do Hero",
          group: "Personalizar",
          icon: ImageIcon,
          keywords: "hero imagem titulo",
          onSelect: () => openEditor("sections", "hero"),
        },
        {
          id: "edit-announcement",
          label: "Editar barra de anúncios",
          group: "Personalizar",
          icon: Megaphone,
          keywords: "anuncio topo",
          onSelect: () => openEditor("sections", "announcement"),
        },
        {
          id: "edit-editorial",
          label: "Editar história da marca",
          group: "Personalizar",
          icon: BookOpen,
          keywords: "editorial historia",
          onSelect: () => openEditor("sections", "editorial"),
        },
        {
          id: "edit-typography",
          label: "Alterar tipografia",
          group: "Personalizar",
          icon: Type,
          keywords: "fontes letras",
          onSelect: () => openEditor("theme"),
        }
      )
    }

    for (const item of marketplaceItems) {
      if (item.theme_id === installation?.theme_id) continue
      list.push({
        id: `apply-theme-${item.theme_id}`,
        label: `Aplicar tema ${item.name}`,
        group: "Temas",
        icon: Palette,
        keywords: `tema ${item.theme_id}`,
        onSelect: () => void handleSwitchTheme(item),
      })
    }

    for (const store of stores) {
      if (store.id === activeStore?.id) continue
      list.push({
        id: `store-${store.id}`,
        label: `Mudar para ${store.name}`,
        group: "Lojas",
        icon: Store,
        keywords: `loja ${store.slug}`,
        onSelect: () => handleSelectStore(store),
      })
    }

    return list
  }, [
    activeStore?.id,
    activeStore?.installation,
    connectedApps,
    handleOpenApps,
    handleSelectStore,
    handleSwitchTheme,
    installation?.theme_id,
    marketplaceItems,
    openConnectMcp,
    openEditor,
    scrollMainToTop,
    scrollToCatalog,
    stores,
  ])

  if (!portalReady) {
    return <ThemeStudioShellSkeleton />
  }

  const renderLayer = (node: React.ReactNode) =>
    createPortal(node, document.body)

  if (view === "editor" && activeStore && draft && liveReport) {
    return renderLayer(
      <>
        <ThemeEditor
          store={activeStore}
          settings={draft.settings}
          sections={draft.sections}
          report={liveReport}
          themeName={previewThemeName}
          initialPanel={editorStartPanel}
          initialSection={editorStartSection}
          isDirty={isDirty}
          isSaving={isSaving}
          canUndo={Boolean(history && history.past.length > 0)}
          canRedo={Boolean(history && history.future.length > 0)}
          onSettingsChange={handleSettingsChange}
          onSectionsChange={handleSectionsChange}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onSave={() => void handleSaveAndPublish()}
          onSaveDraft={() => void handleSaveDraftOnly()}
          onBack={handleBackFromEditor}
          onPreviewDraft={handlePreviewDraft}
          onPreviewLive={handlePreviewLive}
        />

        {leaveConfirmOpen && (
          <div
            className="fixed inset-0 z-[340] flex items-center justify-center bg-black/[0.45] p-4 backdrop-blur-[3px]"
            role="presentation"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                setLeaveConfirmOpen(false)
              }
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="leave-confirm-title"
              className="w-full max-w-[430px] rounded-[24px] border border-white/50 bg-white p-5 shadow-[0_32px_90px_-24px_rgba(15,23,42,0.55)] sm:p-6"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FFF7ED] text-[#C2410C]">
                <AlertCircle className="h-5 w-5" />
              </span>
              <h2
                id="leave-confirm-title"
                className="mt-3 text-[16px] font-semibold tracking-[-0.025em] text-[#18181B]"
              >
                Guardar antes de sair?
              </h2>
              <p className="mt-1.5 text-[12px] leading-relaxed text-[#71717A]">
                Tem alterações que ainda não foram publicadas. Pode guardá-las
                agora, continuar a editar ou sair sem guardar.
              </p>
              <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setLeaveConfirmOpen(false)}
                  className="h-9 rounded-xl px-3.5 text-[11.5px] font-semibold text-[#52525B] transition-colors hover:bg-[#F4F4F5]"
                >
                  Continuar a editar
                </button>
                <button
                  type="button"
                  onClick={discardAndLeave}
                  className="h-9 rounded-xl border border-[#E4E4E8] px-3.5 text-[11.5px] font-semibold text-[#3F3F46] transition-colors hover:bg-[#FAFAFB]"
                >
                  Sair sem guardar
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => void saveAndLeave()}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-[#18181B] px-4 text-[11.5px] font-semibold text-white transition-colors hover:bg-[#2A2A2E] disabled:opacity-50"
                >
                  {isSaving && (
                    <span className="h-3 w-3 animate-spin rounded-full border-[1.5px] border-white/[0.35] border-t-white" />
                  )}
                  Guardar e sair
                </button>
              </div>
            </div>
          </div>
        )}

        {toast && (
          <div
            role="status"
            className={`fixed left-1/2 top-[68px] z-[360] flex max-w-[90vw] -translate-x-1/2 items-center gap-2 rounded-full px-4 py-2 text-[11.5px] font-medium shadow-[0_12px_34px_-12px_rgba(15,23,42,0.45)] ${
              toast.tone === "error"
                ? "bg-[#B91C1C] text-white"
                : "bg-[#18181B] text-white"
            }`}
          >
            {toast.tone === "error" ? (
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={2.6} />
            )}
            <span className="truncate">{toast.message}</span>
          </div>
        )}
      </>
    )
  }

  return renderLayer(
    <>
      <StoreAdminShell
        stores={stores}
        activeStore={activeStore}
        section={view === "apps" ? "apps" : "store"}
        connectedApps={connectedApps}
        appsBusy={busyAppId !== null}
        onOpenApps={handleOpenApps}
        onOpenConnectMcp={() => openConnectMcp()}
        onEdit={
          activeStore?.installation
            ? (panel) => openEditor(panel ?? "sections")
            : undefined
        }
        onOpenStores={() => {
          setAuxError(null)
          setAuxView("stores")
        }}
        onOpenHistory={() => {
          setAuxError(null)
          setAuxView("history")
        }}
        onPreviewLive={handlePreviewLive}
        onPreviewDraft={handlePreviewDraft}
        onGoHome={() => {
          setView("overview")
          requestAnimationFrame(() => scrollMainToTop())
        }}
        onScrollToCatalog={scrollToCatalog}
        commands={commands}
      >
        {view === "apps" ? (
          <AppsView
            activeStore={activeStore}
            mcpUrl={mcpUrl}
            status={mcpStatus}
            isChecking={isCheckingMcp}
            connectedApps={connectedApps}
            busyAppId={busyAppId}
            onOpenConnect={(appId) => openConnectMcp(appId)}
            onRefresh={() => void handleRefreshMcp()}
            onDisconnect={(appId) => void handleDisconnectApp(appId)}
          />
        ) : activeStore ? (
          <ThemeOverview
            activeStore={activeStore}
            items={marketplaceItems}
            previewSettings={previewSettings}
            previewSections={previewSections}
            previewThemeName={previewThemeName}
            hasDraftDelta={isDirty}
            applyingThemeId={applyingThemeId}
            onApplyTheme={(item) => void handleSwitchTheme(item)}
            onPreviewTheme={(item) => setPreviewTheme(item)}
            onEdit={(panel) => openEditor(panel ?? "sections")}
            onPreviewLive={handlePreviewLive}
            onPreviewDraft={handlePreviewDraft}
            onOpenHistory={() => {
              setAuxError(null)
              setAuxView("history")
            }}
          />
        ) : (
          <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center gap-3 px-6 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#6D4AFF] shadow-sm">
              <Store className="h-5 w-5" />
            </span>
            <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-[#18181B]">
              Ainda não há lojas
            </h2>
            <p className="text-[12.5px] leading-relaxed text-[#71717A]">
              Crie a primeira loja para começar a escolher e personalizar temas.
            </p>
            <button
              type="button"
              onClick={() => {
                setAuxError(null)
                setAuxView("stores")
              }}
              className="mt-2 inline-flex h-9 items-center gap-1.5 rounded-full bg-[#18181B] px-4 text-[12px] font-semibold text-white"
            >
              Criar loja
            </button>
          </div>
        )}
      </StoreAdminShell>

      {connectOpen && (
        <ConnectMcpSheet
          mcpUrl={mcpUrl}
          tenantSlug={activeStore?.slug}
          status={mcpStatus}
          isChecking={isCheckingMcp}
          connectedApps={connectedApps}
          initialAppId={connectPresetApp}
          onClose={() => setConnectOpen(false)}
          onRefreshStatus={handleRefreshMcp}
          onConnect={handleConnectApp}
          onViewApps={() => {
            setConnectOpen(false)
            handleOpenApps()
          }}
        />
      )}

      {previewTheme && (
        <ThemePreviewDialog
          item={previewTheme}
          isActive={installation?.theme_id === previewTheme.theme_id}
          isApplying={applyingThemeId === previewTheme.theme_id}
          onClose={() => setPreviewTheme(null)}
          onApply={() => void handleSwitchTheme(previewTheme)}
          onEdit={() => {
            setPreviewTheme(null)
            openEditor()
          }}
        />
      )}

      {auxView === "stores" && (
        <StoreManagerDialog
          stores={stores}
          activeStore={activeStore}
          themes={marketplaceItems}
          isPending={storeBusy}
          error={auxError}
          onClose={() => {
            setAuxView(null)
            setAuxError(null)
          }}
          onSelectStore={handleSelectStore}
          onCreateStore={(input) => void handleCreateStore(input)}
        />
      )}

      {auxView === "history" && activeStore && (
        <HistoryDialog
          store={activeStore}
          isPending={historyBusy}
          error={auxError}
          onClose={() => {
            setAuxView(null)
            setAuxError(null)
          }}
          onRollback={(publicationId) => void handleRollback(publicationId)}
        />
      )}

      {toast && (
        <div
          role="status"
          className={`fixed left-1/2 top-[76px] z-[360] flex max-w-[90vw] -translate-x-1/2 items-center gap-2 rounded-full px-4 py-2 text-[11.5px] font-medium shadow-[0_12px_34px_-12px_rgba(15,23,42,0.45)] sm:top-[84px] ${
            toast.tone === "error"
              ? "bg-[#B91C1C] text-white"
              : "bg-[#18181B] text-white"
          }`}
        >
          {toast.tone === "error" ? (
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          ) : (
            <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={2.6} />
          )}
          <span className="truncate">{toast.message}</span>
        </div>
      )}
    </>
  )
}
