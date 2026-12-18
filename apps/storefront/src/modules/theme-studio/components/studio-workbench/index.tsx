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
  validateThemeDraftAction,
} from "@lib/data/theme-actions"
import {
  ALLOWED_FONT_PAIRS,
  FONT_PAIR_CONFIG,
  HeroLayoutVariant,
  SectionInstance,
  ThemeSettings,
  ThemeValidationReport,
} from "@lib/theme-engine/contracts"
import { validateMindshopTheme } from "@lib/theme-engine/validator"
import {
  getStorefrontMarketplaceMeta,
  STOREFRONT_MARKETPLACE_CATALOG,
} from "@lib/theme-marketplace"
import {
  DEFAULT_TENANT_SLUG,
  findDuplicateStoreName,
  slugifyStoreName,
  validateExplicitStoreSlug,
} from "@lib/tenant"
import { createNextUniqueNavLink } from "@lib/util/nav-links"
import {
  Adjustments,
  ArrowUpRightOnBox,
  BuildingStorefront,
  CheckCircleSolid,
  ComputerDesktop,
  LayoutLeftRight,
  Phone,
  Plus,
  Swatch,
  Trash,
} from "@medusajs/icons"
import Link from "next/link"
import { useRouter } from "next/navigation"
import React, { useMemo, useState, useTransition } from "react"
import IsolatedThemePreview, {
  type StudioFocusSection,
  type StudioViewport,
} from "../isolated-theme-preview"

type StudioWorkbenchProps = {
  countryCode: string
  initialStores: AdminMyshopStoreDTO[]
  themes: AdminThemeReleaseDTO[]
  initialTenantSlug?: string
}

type StudioSidebarTab = "sections" | "tokens" | "marketplace" | "stores"

const FOCUS_OPTIONS: Array<{ id: StudioFocusSection; label: string }> = [
  { id: "all", label: "Todos" },
  { id: "announcement", label: "Anúncio" },
  { id: "header", label: "Cabeçalho" },
  { id: "hero", label: "Hero & Badges" },
  { id: "catalog", label: "Catálogo" },
  { id: "editorial", label: "Editorial" },
]

export default function StudioWorkbench({
  countryCode,
  initialStores,
  themes,
  initialTenantSlug,
}: StudioWorkbenchProps) {
  const router = useRouter()
  const [stores, setStores] = useState<AdminMyshopStoreDTO[]>(initialStores)
  const [selectedSlug, setSelectedSlug] = useState<string>(
    initialTenantSlug &&
      initialStores.some((s) => s.slug === initialTenantSlug)
      ? initialTenantSlug
      : initialStores[0]?.slug || DEFAULT_TENANT_SLUG
  )

  const activeStore = useMemo(
    () => stores.find((s) => s.slug === selectedSlug) || stores[0] || null,
    [stores, selectedSlug]
  )

  const [sidebarTab, setSidebarTab] = useState<StudioSidebarTab>("sections")
  const [focusSection, setFocusSection] = useState<StudioFocusSection>("all")
  const [viewport, setViewport] = useState<StudioViewport>("desktop")

  const [draftSettings, setDraftSettings] = useState<ThemeSettings | null>(
    () =>
      activeStore?.installation?.draft_settings_json
        ? structuredClone(activeStore.installation.draft_settings_json)
        : null
  )
  const [undoSnapshot, setUndoSnapshot] = useState<ThemeSettings | null>(() =>
    activeStore?.installation?.draft_settings_json
      ? structuredClone(activeStore.installation.draft_settings_json)
      : null
  )
  const [draftSections, setDraftSections] = useState<SectionInstance[]>(() =>
    activeStore?.installation?.draft_sections_json
      ? structuredClone(activeStore.installation.draft_sections_json)
      : []
  )
  const [report, setReport] = useState<ThemeValidationReport | null>(() => {
    if (activeStore?.installation?.validation_report) {
      return activeStore.installation.validation_report
    }
    if (
      activeStore?.installation?.draft_settings_json &&
      activeStore?.installation?.draft_sections_json
    ) {
      return validateMindshopTheme(
        activeStore.installation.draft_settings_json,
        activeStore.installation.draft_sections_json
      ).report
    }
    return null
  })

  const [hasUnsaved, setHasUnsaved] = useState(false)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [slugTouched, setSlugTouched] = useState(false)
  const [storeSearch, setStoreSearch] = useState("")
  const [newStore, setNewStore] = useState({
    name: "",
    slug: "",
    primary_domain: "",
    theme_id: "sky-blue",
  })
  const [isPending, startTransition] = useTransition()

  const cleanedNewName = newStore.name.trim().replace(/\s+/g, " ")
  const newNameConflict = useMemo(
    () =>
      cleanedNewName ? findDuplicateStoreName(cleanedNewName, stores) : null,
    [cleanedNewName, stores]
  )
  const newSlugValidation = useMemo(
    () =>
      newStore.slug.trim() ? validateExplicitStoreSlug(newStore.slug) : null,
    [newStore.slug]
  )
  const newSlugConflict = useMemo(
    () =>
      Boolean(
        newSlugValidation?.valid &&
          stores.some((s) => s.slug.toLowerCase() === newSlugValidation.normalized)
      ),
    [newSlugValidation, stores]
  )
  const canCreateStore = Boolean(
    cleanedNewName.length >= 2 &&
      !newNameConflict &&
      newSlugValidation?.valid &&
      !newSlugConflict
  )
  const filteredStores = useMemo(() => {
    const q = storeSearch.trim().toLowerCase()
    if (!q) return stores
    return stores.filter(
      (s) =>
        s.name.toLowerCase().includes(q) || s.slug.toLowerCase().includes(q)
    )
  }, [stores, storeSearch])

  const marketplaceItems = useMemo(() => {
    const byId = new Map(themes.map((t) => [t.theme_id, t]))
    return STOREFRONT_MARKETPLACE_CATALOG.map((entry) => {
      const release = byId.get(entry.theme_id)
      return {
        ...entry,
        name: release?.name || entry.name,
        version: release?.version || entry.version,
        description: release?.description || entry.description,
      }
    })
  }, [themes])

  const updateDraft = (next: ThemeSettings) => {
    setDraftSettings(next)
    setHasUnsaved(true)
  }

  const syncStoreIntoDraft = (store: AdminMyshopStoreDTO) => {
    if (!store.installation) return
    const nextSettings = structuredClone(store.installation.draft_settings_json)
    const nextSections = structuredClone(store.installation.draft_sections_json)
    setDraftSettings(nextSettings)
    setUndoSnapshot(structuredClone(nextSettings))
    setDraftSections(nextSections)
    setHasUnsaved(false)
    setReport(
      store.installation.validation_report ??
        validateMindshopTheme(nextSettings, nextSections).report
    )
  }

  const refreshState = async (targetSlug?: string) => {
    const next = await listStudioStateAction()
    setStores(next.stores)
    const slugToPick = targetSlug || selectedSlug
    const picked =
      next.stores.find((s) => s.slug === slugToPick) || next.stores[0]
    if (picked) {
      setSelectedSlug(picked.slug)
      syncStoreIntoDraft(picked)
    }
  }

  const handleSelectStore = (store: AdminMyshopStoreDTO) => {
    setSelectedSlug(store.slug)
    syncStoreIntoDraft(store)
    setStatusMessage(null)
    setErrorMessage(null)
    startTransition(async () => {
      await setActiveTenantCookieAction(store.slug)
      router.refresh()
    })
  }

  const handleSaveDraft = () => {
    if (!activeStore || !draftSettings) return
    setStatusMessage(null)
    setErrorMessage(null)
    startTransition(async () => {
      try {
        const res = await saveThemeDraftAction({
          storeId: activeStore.id,
          settings: draftSettings,
          sections: draftSections,
        })
        setReport(res.report)
        await refreshState(activeStore.slug)
        setStatusMessage("Rascunho guardado e validado.")
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : "Erro ao guardar rascunho."
        )
      }
    })
  }

  const handleValidate = () => {
    if (!draftSettings) return
    setStatusMessage(null)
    setErrorMessage(null)
    startTransition(async () => {
      try {
        const res = await validateThemeDraftAction({
          settings: draftSettings,
          sections: draftSections,
        })
        setReport(res.report)
        setStatusMessage(
          res.valid
            ? "Tema aprovado nas regras WCAG AA e estrutura Mindshop."
            : "Existem erros bloqueantes no tema."
        )
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : "Falha na validação."
        )
      }
    })
  }

  // Primary Top-Left "Aplicar": saves draft & publishes immediately across all profiles
  const handleApplyAndPublish = () => {
    if (!activeStore || !draftSettings) return
    setStatusMessage(null)
    setErrorMessage(null)
    startTransition(async () => {
      try {
        await saveThemeDraftAction({
          storeId: activeStore.id,
          settings: draftSettings,
          sections: draftSections,
        })
        const res = await publishThemeAction(activeStore.id)
        setReport(res.report)
        await refreshState(activeStore.slug)
        router.refresh()
        setStatusMessage(
          `Melhorias aplicadas e publicadas na revisão #${res.publication.publication_number}.`
        )
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : "Falha ao aplicar tema."
        )
      }
    })
  }

  const handleSwitchMarketplaceTheme = (
    themeId: string,
    version: string,
    themeName: string
  ) => {
    if (!activeStore) return
    setStatusMessage(null)
    setErrorMessage(null)
    startTransition(async () => {
      try {
        await switchStoreThemeAction({
          storeId: activeStore.id,
          theme_id: themeId,
          theme_version: version,
          publish_immediately: true,
        })
        await refreshState(activeStore.slug)
        router.refresh()
        setStatusMessage(`Aderência concluída: ${themeName} aplicado na loja.`)
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : "Falha ao aplicar tema."
        )
      }
    })
  }

  const handleRollback = (publicationId: string) => {
    if (!activeStore) return
    setStatusMessage(null)
    setErrorMessage(null)
    startTransition(async () => {
      try {
        await rollbackStoreThemeAction({
          storeId: activeStore.id,
          publication_id: publicationId,
        })
        await refreshState(activeStore.slug)
        router.refresh()
        setStatusMessage("Publicação restaurada com sucesso.")
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : "Falha ao restaurar versão."
        )
      }
    })
  }

  const handleCreateStore = (e: React.FormEvent) => {
    e.preventDefault()
    if (!cleanedNewName || cleanedNewName.length < 2) {
      setErrorMessage("Informe um nome de loja com pelo menos 2 caracteres.")
      return
    }
    if (newNameConflict) {
      setErrorMessage(
        `O nome de loja '${cleanedNewName}' já está em uso por '${newNameConflict.name}'.`
      )
      return
    }
    if (!newSlugValidation || !newSlugValidation.valid) {
      setErrorMessage(
        newSlugValidation?.reason ||
          "Informe um slug válido usando apenas letras minúsculas."
      )
      return
    }
    if (newSlugConflict) {
      setErrorMessage(
        `Já existe uma loja com o slug '/${newSlugValidation.normalized}'.`
      )
      return
    }

    setStatusMessage(null)
    setErrorMessage(null)
    startTransition(async () => {
      try {
        const res = await provisionTenantStoreAction({
          name: cleanedNewName,
          slug: newSlugValidation.normalized,
          primary_domain:
            newStore.primary_domain.trim().toLowerCase() ||
            `${newSlugValidation.normalized}.myshop.local`,
          theme_id: newStore.theme_id,
        })
        setShowCreateForm(false)
        setSlugTouched(false)
        setNewStore({
          name: "",
          slug: "",
          primary_domain: "",
          theme_id: "sky-blue",
        })
        await refreshState(res.store.slug)
        router.refresh()
        setStatusMessage(`Loja ${res.store.name} criada e ativada.`)
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : "Erro ao criar loja."
        )
      }
    })
  }

  if (!activeStore || !draftSettings) {
    return (
      <div className="content-container py-12">
        <p className="text-sm text-[#5A606D]">
          Nenhuma loja disponível no Estúdio de Temas.
        </p>
      </div>
    )
  }

  const activeFocusKey =
    focusSection === "all" ? "hero" : focusSection

  return (
    <div
      className="min-h-screen bg-[#FAF9F7] py-6"
      data-testid="theme-studio-workbench"
    >
      <div className="content-container flex flex-col gap-5">
        {/* Top Shopify-Style Customizer Header with "Aplicar" in Top-Left */}
        <div className="rounded-3xl bg-white px-5 py-4 shadow-[0_4px_30px_-10px_rgba(24,24,27,0.06)]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            {/* Top-Left Primary CTA + Draft controls */}
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                data-testid="studio-apply-top-left"
                disabled={isPending}
                onClick={handleApplyAndPublish}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1F2937] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#111827] disabled:opacity-50"
              >
                <CheckCircleSolid className="h-3.5 w-3.5" />
                <span>Aplicar</span>
              </button>

              <button
                type="button"
                disabled={isPending}
                onClick={handleSaveDraft}
                className="rounded-xl bg-[#F6F6F4] px-3.5 py-2 text-xs font-medium text-[#1A1C20] transition-colors hover:bg-[#EAEAE6] disabled:opacity-50"
              >
                Guardar Rascunho
              </button>

              {hasUnsaved && undoSnapshot && (
                <button
                  type="button"
                  onClick={() => {
                    setDraftSettings(structuredClone(undoSnapshot))
                    setHasUnsaved(false)
                  }}
                  className="rounded-xl bg-[#F6F6F4] px-3 py-2 text-xs font-medium text-[#5A606D] hover:bg-[#EAEAE6]"
                >
                  Desfazer
                </button>
              )}

              <div className="ml-1 hidden h-5 w-[1px] bg-[#E4E4E7] md:block" />

              <div className="hidden flex-col md:flex">
                <span className="text-xs font-semibold text-[#1A1C20]">
                  {activeStore.name} ·{" "}
                  <span className="font-normal text-[#5A606D]">
                    {getStorefrontMarketplaceMeta(
                      activeStore.installation?.theme_id || "obsidian-noir"
                    ).name}
                  </span>
                </span>
                <span className="text-[11px] text-[#6B7280] tabular-nums">
                  Revisão #{activeStore.installation?.published_revision ?? 0} ·{" "}
                  {hasUnsaved
                    ? "Alterações por aplicar"
                    : "Montra sincronizada"}
                </span>
              </div>
            </div>

            {/* Right: Viewport + Quick Store Dropdown + Live Links */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center rounded-xl bg-[#F6F6F4] p-1">
                <button
                  type="button"
                  title="Prévia Desktop"
                  onClick={() => setViewport("desktop")}
                  className={`flex h-7 w-8 items-center justify-center rounded-lg transition-colors ${
                    viewport === "desktop"
                      ? "bg-white text-[#1A1C20] shadow-xs"
                      : "text-[#6B7280] hover:text-[#1A1C20]"
                  }`}
                >
                  <ComputerDesktop className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  title="Prévia Telemóvel"
                  onClick={() => setViewport("mobile")}
                  className={`flex h-7 w-8 items-center justify-center rounded-lg transition-colors ${
                    viewport === "mobile"
                      ? "bg-white text-[#1A1C20] shadow-xs"
                      : "text-[#6B7280] hover:text-[#1A1C20]"
                  }`}
                >
                  <Phone className="h-3.5 w-3.5" />
                </button>
              </div>

              <select
                aria-label="Selecionar loja ativa"
                value={activeStore.slug}
                onChange={(e) => {
                  const found = stores.find((s) => s.slug === e.target.value)
                  if (found) handleSelectStore(found)
                }}
                className="rounded-xl bg-[#F6F6F4] px-3 py-2 text-xs font-medium text-[#1A1C20]"
              >
                {stores.map((s) => (
                  <option key={s.id} value={s.slug}>
                    {s.name} (/{s.slug})
                  </option>
                ))}
              </select>

              <Link
                href={`/${activeStore.slug}/${countryCode}?preview=draft`}
                className="rounded-xl bg-[#F6F6F4] px-3 py-2 text-xs font-medium text-[#1A1C20] hover:bg-[#EAEAE6]"
              >
                Rascunho
              </Link>

              <Link
                href={`/${activeStore.slug}/${countryCode}`}
                className="inline-flex items-center gap-1 rounded-xl bg-[#F6F6F4] px-3 py-2 text-xs font-medium text-[#1A1C20] hover:bg-[#EAEAE6]"
              >
                <span>Ver Loja</span>
                <ArrowUpRightOnBox className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>

        {(statusMessage || errorMessage) && (
          <div
            className={`rounded-2xl px-4 py-3 text-xs font-medium ${
              errorMessage
                ? "bg-red-50 text-red-800"
                : "bg-[#ECFDF5] text-[#059669]"
            }`}
          >
            {errorMessage || statusMessage}
          </div>
        )}

        {/* Main Studio Grid: Shopify Icon Rail + Drawer + Isolated Previews */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
          {/* Left: Shopify OS 2.0-style Icon Rail + Sidebar */}
          <div className="lg:col-span-5 xl:col-span-4 flex flex-col sm:flex-row overflow-hidden rounded-3xl bg-white shadow-[0_4px_30px_-10px_rgba(24,24,27,0.06)]">
            <div className="flex flex-row sm:flex-col sm:w-12 shrink-0 items-center justify-around sm:justify-start gap-2 border-b sm:border-b-0 sm:border-r border-[#EAEAE6] bg-[#F6F6F4] px-3 py-2 sm:px-0 sm:py-3">
              <button
                type="button"
                title="Secções & Elementos"
                data-testid="studio-rail-sections"
                onClick={() => setSidebarTab("sections")}
                className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors ${
                  sidebarTab === "sections"
                    ? "bg-[#1F2937] text-white"
                    : "text-[#5A606D] hover:bg-white hover:text-[#1A1C20]"
                }`}
              >
                <LayoutLeftRight className="h-4 w-4" />
              </button>

              <button
                type="button"
                title="Estilo Global & Auditoria"
                data-testid="studio-rail-tokens"
                onClick={() => setSidebarTab("tokens")}
                className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors ${
                  sidebarTab === "tokens"
                    ? "bg-[#1F2937] text-white"
                    : "text-[#5A606D] hover:bg-white hover:text-[#1A1C20]"
                }`}
              >
                <Adjustments className="h-4 w-4" />
              </button>

              <button
                type="button"
                title="Marketplace de Temas"
                data-testid="studio-rail-marketplace"
                onClick={() => setSidebarTab("marketplace")}
                className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors ${
                  sidebarTab === "marketplace"
                    ? "bg-[#1F2937] text-white"
                    : "text-[#5A606D] hover:bg-white hover:text-[#1A1C20]"
                }`}
              >
                <Swatch className="h-4 w-4" />
              </button>

              <button
                type="button"
                title="Lojas & Histórico"
                data-testid="studio-rail-stores"
                onClick={() => setSidebarTab("stores")}
                className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors ${
                  sidebarTab === "stores"
                    ? "bg-[#1F2937] text-white"
                    : "text-[#5A606D] hover:bg-white hover:text-[#1A1C20]"
                }`}
              >
                <BuildingStorefront className="h-4 w-4" />
              </button>
            </div>

            {/* Sidebar Drawer Content */}
            <div className="flex min-w-0 flex-1 flex-col gap-4 p-4 max-h-[760px] overflow-y-auto">
              {/* TAB 1: SECTIONS & ELEMENTS */}
              {sidebarTab === "sections" && (
                <>
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-[11px] font-medium text-[#6B7280]">
                        Personalizador estilo Shopify
                      </span>
                      <h2 className="text-sm font-semibold text-[#1A1C20]">
                        Secções &amp; Elementos
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setFocusSection(focusSection === "all" ? "hero" : "all")
                      }
                      className="rounded-lg bg-[#F6F6F4] px-2.5 py-1 text-[11px] font-medium text-[#1A1C20]"
                    >
                      {focusSection === "all" ? "Focar Hero" : "Ver Todos"}
                    </button>
                  </div>

                  <div className="flex flex-col gap-1 rounded-2xl bg-[#F6F6F4] p-2">
                    {FOCUS_OPTIONS.filter((o) => o.id !== "all").map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setFocusSection(opt.id)}
                        className={`rounded-xl px-3 py-2 text-left text-xs font-medium transition-colors ${
                          activeFocusKey === opt.id
                            ? "bg-white text-[#1A1C20] shadow-xs"
                            : "text-[#5A606D] hover:bg-white/60"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  {activeFocusKey === "announcement" && (
                    <div className="flex flex-col gap-3 rounded-2xl bg-[#F6F6F4] p-4">
                      <label className="flex items-center justify-between text-xs font-medium text-[#1A1C20]">
                        <span>Exibir barra de anúncio</span>
                        <input
                          type="checkbox"
                          checked={draftSettings.announcement.enabled}
                          onChange={(e) =>
                            updateDraft({
                              ...draftSettings,
                              announcement: {
                                ...draftSettings.announcement,
                                enabled: e.target.checked,
                              },
                            })
                          }
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-xs">
                        <span className="text-[#5A606D]">Badge do Anúncio</span>
                        <input
                          type="text"
                          value={draftSettings.announcement.badge ?? ""}
                          placeholder="Ex: Envio Expresso"
                          onChange={(e) =>
                            updateDraft({
                              ...draftSettings,
                              announcement: {
                                ...draftSettings.announcement,
                                badge: e.target.value,
                              },
                            })
                          }
                          className="rounded-xl bg-white px-3 py-2 text-xs text-[#1A1C20]"
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-xs">
                        <span className="text-[#5A606D]">Texto do Anúncio</span>
                        <input
                          type="text"
                          value={draftSettings.announcement.text}
                          onChange={(e) =>
                            updateDraft({
                              ...draftSettings,
                              announcement: {
                                ...draftSettings.announcement,
                                text: e.target.value,
                              },
                            })
                          }
                          className="rounded-xl bg-white px-3 py-2 text-xs text-[#1A1C20]"
                        />
                      </label>
                    </div>
                  )}

                  {activeFocusKey === "header" && (
                    <div className="flex flex-col gap-3 rounded-2xl bg-[#F6F6F4] p-4">
                      <label className="flex items-center justify-between text-xs font-medium text-[#1A1C20]">
                        <span>Mostrar pesquisa no cabeçalho</span>
                        <input
                          type="checkbox"
                          checked={draftSettings.header.show_search}
                          onChange={(e) =>
                            updateDraft({
                              ...draftSettings,
                              header: {
                                ...draftSettings.header,
                                show_search: e.target.checked,
                              },
                            })
                          }
                        />
                      </label>

                      <div className="flex items-center justify-between">
                        <span className="text-xs text-[#5A606D]">
                          Links do menu (3 a 5)
                        </span>
                        {draftSettings.header.nav_links.length < 5 && (
                          <button
                            type="button"
                            onClick={() =>
                              updateDraft({
                                ...draftSettings,
                                header: {
                                  ...draftSettings.header,
                                  nav_links: [
                                    ...draftSettings.header.nav_links,
                                    createNextUniqueNavLink(
                                      draftSettings.header.nav_links
                                    ),
                                  ],
                                },
                              })
                            }
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2563EB]"
                          >
                            <Plus className="h-3 w-3" />
                            Link
                          </button>
                        )}
                      </div>

                      {draftSettings.header.nav_links.map((link, idx) => (
                        <div
                          key={idx}
                          className="grid grid-cols-12 items-center gap-1.5"
                        >
                          <input
                            type="text"
                            value={link.label}
                            onChange={(e) => {
                              const next = [...draftSettings.header.nav_links]
                              next[idx] = { ...link, label: e.target.value }
                              updateDraft({
                                ...draftSettings,
                                header: {
                                  ...draftSettings.header,
                                  nav_links: next,
                                },
                              })
                            }}
                            className="col-span-5 rounded-xl bg-white px-2.5 py-1.5 text-xs text-[#1A1C20]"
                          />
                          <input
                            type="text"
                            value={link.href}
                            onChange={(e) => {
                              const next = [...draftSettings.header.nav_links]
                              next[idx] = { ...link, href: e.target.value }
                              updateDraft({
                                ...draftSettings,
                                header: {
                                  ...draftSettings.header,
                                  nav_links: next,
                                },
                              })
                            }}
                            className="col-span-6 rounded-xl bg-white px-2.5 py-1.5 text-xs text-[#1A1C20]"
                          />
                          {draftSettings.header.nav_links.length > 3 && (
                            <button
                              type="button"
                              onClick={() => {
                                const next =
                                  draftSettings.header.nav_links.filter(
                                    (_, i) => i !== idx
                                  )
                                updateDraft({
                                  ...draftSettings,
                                  header: {
                                    ...draftSettings.header,
                                    nav_links: next,
                                  },
                                })
                              }}
                              className="col-span-1 flex justify-end text-[#6B7280] hover:text-red-600"
                            >
                              <Trash className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {activeFocusKey === "hero" && (
                    <div className="flex flex-col gap-3 rounded-2xl bg-[#F6F6F4] p-4">
                      <label className="flex flex-col gap-1 text-xs">
                        <span className="text-[#5A606D]">Layout do Hero</span>
                        <select
                          value={draftSettings.hero.layout_variant}
                          onChange={(e) =>
                            updateDraft({
                              ...draftSettings,
                              hero: {
                                ...draftSettings.hero,
                                layout_variant: e.target
                                  .value as HeroLayoutVariant,
                              },
                            })
                          }
                          className="rounded-xl bg-white px-3 py-2 text-xs text-[#1A1C20]"
                        >
                          <option value="full_bleed">Full Bleed</option>
                          <option value="ribbon_card">Ribbon Card</option>
                          <option value="split_showcase">Split Showcase</option>
                        </select>
                      </label>

                      <div className="grid grid-cols-2 gap-2">
                        <label className="flex flex-col gap-1 text-xs">
                          <span className="text-[#5A606D]">Eyebrow</span>
                          <input
                            type="text"
                            value={draftSettings.hero.eyebrow}
                            onChange={(e) =>
                              updateDraft({
                                ...draftSettings,
                                hero: {
                                  ...draftSettings.hero,
                                  eyebrow: e.target.value,
                                },
                              })
                            }
                            className="rounded-xl bg-white px-3 py-2 text-xs text-[#1A1C20]"
                          />
                        </label>
                        <label className="flex flex-col gap-1 text-xs">
                          <span className="text-[#5A606D]">Badge do Hero</span>
                          <input
                            type="text"
                            value={draftSettings.hero.badge ?? ""}
                            placeholder="Ex: Coleção Oficial"
                            onChange={(e) =>
                              updateDraft({
                                ...draftSettings,
                                hero: {
                                  ...draftSettings.hero,
                                  badge: e.target.value,
                                },
                              })
                            }
                            className="rounded-xl bg-white px-3 py-2 text-xs text-[#1A1C20]"
                          />
                        </label>
                      </div>

                      <label className="flex flex-col gap-1 text-xs">
                        <span className="text-[#5A606D]">Título Principal</span>
                        <input
                          type="text"
                          value={draftSettings.hero.headline}
                          onChange={(e) =>
                            updateDraft({
                              ...draftSettings,
                              hero: {
                                ...draftSettings.hero,
                                headline: e.target.value,
                              },
                            })
                          }
                          className="rounded-xl bg-white px-3 py-2 text-xs text-[#1A1C20]"
                        />
                      </label>

                      <label className="flex flex-col gap-1 text-xs">
                        <span className="text-[#5A606D]">Subtítulo</span>
                        <textarea
                          rows={2}
                          value={draftSettings.hero.subheadline}
                          onChange={(e) =>
                            updateDraft({
                              ...draftSettings,
                              hero: {
                                ...draftSettings.hero,
                                subheadline: e.target.value,
                              },
                            })
                          }
                          className="rounded-xl bg-white px-3 py-2 text-xs text-[#1A1C20]"
                        />
                      </label>

                      <label className="flex flex-col gap-1 text-xs">
                        <span className="text-[#5A606D]">Texto CTA</span>
                        <input
                          type="text"
                          value={draftSettings.hero.cta_label}
                          onChange={(e) =>
                            updateDraft({
                              ...draftSettings,
                              hero: {
                                ...draftSettings.hero,
                                cta_label: e.target.value,
                              },
                            })
                          }
                          className="rounded-xl bg-white px-3 py-2 text-xs text-[#1A1C20]"
                        />
                      </label>
                    </div>
                  )}

                  {activeFocusKey === "catalog" && (
                    <div className="flex flex-col gap-3 rounded-2xl bg-[#F6F6F4] p-4">
                      <label className="flex flex-col gap-1 text-xs">
                        <span className="text-[#5A606D]">
                          Raio dos Cantos ({draftSettings.tokens.border_radius_px}
                          px)
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={16}
                          step={2}
                          value={draftSettings.tokens.border_radius_px}
                          onChange={(e) =>
                            updateDraft({
                              ...draftSettings,
                              tokens: {
                                ...draftSettings.tokens,
                                border_radius_px: Number(e.target.value),
                              },
                            })
                          }
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-xs">
                        <span className="text-[#5A606D]">Nome da Marca</span>
                        <input
                          type="text"
                          value={draftSettings.brand.store_name}
                          onChange={(e) =>
                            updateDraft({
                              ...draftSettings,
                              brand: {
                                ...draftSettings.brand,
                                store_name: e.target.value,
                              },
                            })
                          }
                          className="rounded-xl bg-white px-3 py-2 text-xs text-[#1A1C20]"
                        />
                      </label>
                    </div>
                  )}

                  {activeFocusKey === "editorial" && (
                    <div className="flex flex-col gap-3 rounded-2xl bg-[#F6F6F4] p-4">
                      <label className="flex flex-col gap-1 text-xs">
                        <span className="text-[#5A606D]">Título Editorial</span>
                        <input
                          type="text"
                          value={draftSettings.editorial.title}
                          onChange={(e) =>
                            updateDraft({
                              ...draftSettings,
                              editorial: {
                                ...draftSettings.editorial,
                                title: e.target.value,
                              },
                            })
                          }
                          className="rounded-xl bg-white px-3 py-2 text-xs text-[#1A1C20]"
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-xs">
                        <span className="text-[#5A606D]">História da Marca</span>
                        <textarea
                          rows={3}
                          value={draftSettings.editorial.body}
                          onChange={(e) =>
                            updateDraft({
                              ...draftSettings,
                              editorial: {
                                ...draftSettings.editorial,
                                body: e.target.value,
                              },
                            })
                          }
                          className="rounded-xl bg-white px-3 py-2 text-xs text-[#1A1C20]"
                        />
                      </label>
                    </div>
                  )}
                </>
              )}

              {/* TAB 2: TOKENS & WCAG AA AUDIT */}
              {sidebarTab === "tokens" && (
                <>
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-[#1A1C20]">
                      Estilo Global &amp; Auditoria
                    </h2>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={handleValidate}
                      className="text-xs font-medium text-[#2563EB] hover:underline"
                    >
                      Revalidar
                    </button>
                  </div>

                  <div className="flex flex-col gap-3 rounded-2xl bg-[#F6F6F4] p-4">
                    <label className="flex flex-col gap-1 text-xs">
                      <span className="text-[#5A606D]">Par Tipográfico</span>
                      <select
                        value={draftSettings.tokens.font_pair}
                        onChange={(e) =>
                          updateDraft({
                            ...draftSettings,
                            tokens: {
                              ...draftSettings.tokens,
                              font_pair: e.target
                                .value as ThemeSettings["tokens"]["font_pair"],
                            },
                          })
                        }
                        className="rounded-xl bg-white px-3 py-2 text-xs text-[#1A1C20]"
                      >
                        {ALLOWED_FONT_PAIRS.map((pair) => (
                          <option key={pair} value={pair}>
                            {FONT_PAIR_CONFIG[pair].label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          ["bg_canvas", "Canvas"],
                          ["bg_surface", "Superfície"],
                          ["fg_primary", "Texto"],
                          ["accent_primary", "Acento"],
                        ] as const
                      ).map(([key, label]) => (
                        <label key={key} className="flex flex-col gap-1 text-xs">
                          <span className="text-[#5A606D]">{label}</span>
                          <div className="flex items-center gap-2 rounded-xl bg-white px-2.5 py-1.5">
                            <input
                              type="color"
                              value={draftSettings.tokens[key]}
                              onChange={(e) =>
                                updateDraft({
                                  ...draftSettings,
                                  tokens: {
                                    ...draftSettings.tokens,
                                    [key]: e.target.value,
                                  },
                                })
                              }
                              className="h-5 w-5 border-0 bg-transparent p-0"
                            />
                            <span className="font-mono text-[11px] text-[#1A1C20]">
                              {draftSettings.tokens[key]}
                            </span>
                          </div>
                        </label>
                      ))}
                    </div>
                  </div>

                  {report && (
                    <div className="flex flex-col gap-2 rounded-2xl bg-[#F6F6F4] p-4">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#1A1C20]">
                          Score WCAG AA
                        </span>
                        <span
                          className={`text-xs font-semibold tabular-nums ${
                            report.is_valid
                              ? "text-[#059669]"
                              : "text-red-700"
                          }`}
                        >
                          {report.score}% ·{" "}
                          {report.is_valid ? "Aprovado" : "Bloqueado"}
                        </span>
                      </div>
                      {report.checks.map((check) => (
                        <div
                          key={check.code}
                          className="rounded-xl bg-white px-3 py-2 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-[#1A1C20]">
                              {check.label}
                            </span>
                            <span
                              className={`text-[10px] font-semibold ${
                                check.passed ? "text-[#059669]" : "text-red-700"
                              }`}
                            >
                              {check.passed ? "OK" : "FALHA"}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-[#5A606D]">
                            {check.detail}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}

              {/* TAB 3: MARKETPLACE (Hugo J.S Capolo + 0 Kz) */}
              {sidebarTab === "marketplace" && (
                <div className="flex flex-col gap-3" data-testid="studio-marketplace-panel">
                  <div>
                    <span className="text-[11px] font-medium text-[#6B7280]">
                      Fase 1 · Criado por Hugo J.S Capolo
                    </span>
                    <h2 className="text-sm font-semibold text-[#1A1C20]">
                      Marketplace de Temas
                    </h2>
                  </div>

                  {marketplaceItems.map((item) => {
                    const isActive =
                      activeStore.installation?.theme_id === item.theme_id
                    return (
                      <div
                        key={item.theme_id}
                        className="overflow-hidden rounded-2xl bg-[#F6F6F4]"
                      >
                        <img
                          src={item.cover_image}
                          alt={item.name}
                          className="h-32 w-full object-cover"
                        />
                        <div className="flex flex-col gap-2 p-3.5">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="text-xs font-semibold text-[#1A1C20]">
                                {item.name}
                              </div>
                              <div className="text-[11px] text-[#6B7280]">
                                Por {item.creator_name}
                              </div>
                            </div>
                            <span className="text-xs font-semibold tabular-nums text-[#059669]">
                              {item.price_formatted}
                            </span>
                          </div>
                          <p className="text-[11px] leading-relaxed text-[#5A606D]">
                            {item.description}
                          </p>
                          <button
                            type="button"
                            disabled={isPending || isActive}
                            onClick={() =>
                              handleSwitchMarketplaceTheme(
                                item.theme_id,
                                item.version,
                                item.name
                              )
                            }
                            className={`mt-1 w-full rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                              isActive
                                ? "bg-white text-[#5A606D]"
                                : "bg-[#1F2937] text-white hover:bg-[#111827]"
                            }`}
                          >
                            {isActive
                              ? "Aplicado nesta loja"
                              : "Aderir e Aplicar"}
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}

              {/* TAB 4: STORES & HISTORY */}
              {sidebarTab === "stores" && (
                <div className="flex flex-col gap-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-[#1A1C20]">
                      Lojas ({stores.length})
                    </h2>
                    <button
                      type="button"
                      onClick={() => setShowCreateForm((v) => !v)}
                      className="text-xs font-medium text-[#2563EB] hover:underline"
                    >
                      {showCreateForm ? "Fechar" : "+ Nova loja"}
                    </button>
                  </div>

                  {showCreateForm && (
                    <form
                      onSubmit={handleCreateStore}
                      data-testid="studio-create-store-form"
                      className="flex flex-col gap-2.5 rounded-2xl bg-[#F6F6F4] p-3.5"
                    >
                      <input
                        type="text"
                        required
                        data-testid="studio-store-name-input"
                        placeholder="Nome da loja (ex: CapShop)"
                        value={newStore.name}
                        onChange={(e) => {
                          const nextName = e.target.value
                          const autoSlug = slugifyStoreName(nextName)
                          setNewStore((p) => ({
                            ...p,
                            name: nextName,
                            slug: slugTouched ? p.slug : autoSlug,
                            primary_domain: slugTouched
                              ? p.primary_domain
                              : autoSlug
                                ? `${autoSlug}.myshop.local`
                                : "",
                          }))
                        }}
                        className="rounded-xl bg-white px-3 py-2 text-xs text-[#1A1C20]"
                      />
                      {newNameConflict && (
                        <p className="text-[11px] text-red-700">
                          Nome em uso por &quot;{newNameConflict.name}&quot;.
                        </p>
                      )}
                      <input
                        type="text"
                        required
                        data-testid="studio-store-slug-input"
                        placeholder="slug-da-loja (minúsculas)"
                        value={newStore.slug}
                        onChange={(e) => {
                          setSlugTouched(true)
                          setNewStore((p) => ({
                            ...p,
                            slug: e.target.value.replace(/[^a-zA-Z0-9-]/g, ""),
                          }))
                        }}
                        className="rounded-xl bg-white px-3 py-2 text-xs text-[#1A1C20]"
                      />
                      {newSlugValidation && !newSlugValidation.valid && (
                        <p className="text-[11px] text-red-700">
                          {newSlugValidation.reason}
                        </p>
                      )}
                      {newSlugConflict && (
                        <p className="text-[11px] text-red-700">
                          O slug &apos;{newStore.slug}&apos; já existe.
                        </p>
                      )}
                      <button
                        type="submit"
                        disabled={isPending || !canCreateStore}
                        className="rounded-xl bg-[#1F2937] px-3 py-2 text-xs font-semibold text-white disabled:opacity-45"
                      >
                        Criar Loja
                      </button>
                    </form>
                  )}

                  <input
                    type="search"
                    value={storeSearch}
                    onChange={(e) => setStoreSearch(e.target.value)}
                    placeholder="Pesquisar loja (ex: capshop)"
                    className="rounded-xl bg-[#F6F6F4] px-3 py-2 text-xs text-[#1A1C20]"
                  />

                  <div className="flex flex-col gap-2">
                    {filteredStores.map((store) => (
                      <button
                        key={store.id}
                        type="button"
                        onClick={() => handleSelectStore(store)}
                        className={`rounded-2xl p-3 text-left transition-colors ${
                          store.id === activeStore.id
                            ? "bg-[#1F2937] text-white"
                            : "bg-[#F6F6F4] text-[#1A1C20] hover:bg-[#EAEAE6]"
                        }`}
                      >
                        <div className="text-xs font-semibold">{store.name}</div>
                        <div
                          className={`mt-0.5 text-[11px] ${
                            store.id === activeStore.id
                              ? "text-zinc-300"
                              : "text-[#5A606D]"
                          }`}
                        >
                          /{store.slug} · {store.installation?.theme_id || "—"}
                        </div>
                      </button>
                    ))}
                  </div>

                  {activeStore.publications.length > 0 && (
                    <div className="flex flex-col gap-2 border-t border-[#EAEAE6] pt-3">
                      <span className="text-xs font-semibold text-[#1A1C20]">
                        Histórico de Publicações
                      </span>
                      {activeStore.publications.slice(0, 5).map((pub) => (
                        <div
                          key={pub.id}
                          className="flex items-center justify-between gap-2 rounded-xl bg-[#F6F6F4] p-2.5 text-xs"
                        >
                          <div>
                            <div className="font-medium text-[#1A1C20]">
                              #{pub.publication_number} · {pub.theme_id}
                            </div>
                            <div className="text-[11px] text-[#5A606D]">
                              {pub.published_by}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleRollback(pub.id)}
                            className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-medium text-[#1A1C20] hover:bg-[#EAEAE6]"
                          >
                            Restaurar
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right: Isolated Focused Theme Preview Area */}
          <div className="lg:col-span-7 xl:col-span-8 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-white p-4 shadow-[0_4px_30px_-10px_rgba(24,24,27,0.06)]">
              <div>
                <h2 className="text-xs font-semibold text-[#1A1C20]">
                  Prévias Isoladas por Elemento
                </h2>
                <p className="text-[11px] text-[#5A606D]">
                  Clique em qualquer secção abaixo para editar textos, badges e
                  cabeçalho e clique em &quot;Aplicar&quot; no topo esquerdo.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[#F6F6F4] p-1">
                {FOCUS_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setFocusSection(opt.id)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                      focusSection === opt.id
                        ? "bg-white text-[#1A1C20] shadow-xs"
                        : "text-[#5A606D] hover:text-[#1A1C20]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-3xl bg-[#F2F1EE] p-5">
              <IsolatedThemePreview
                settings={draftSettings}
                focusSection={focusSection}
                viewport={viewport}
                onSelectSection={(sec) => {
                  setSidebarTab("sections")
                  setFocusSection(sec)
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
