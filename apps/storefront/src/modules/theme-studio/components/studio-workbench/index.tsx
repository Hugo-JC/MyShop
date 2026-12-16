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
  DEFAULT_TENANT_SLUG,
  findDuplicateStoreName,
  slugifyStoreName,
  validateExplicitStoreSlug,
} from "@lib/tenant"
import Link from "next/link"
import { useRouter } from "next/navigation"
import React, { useMemo, useState, useTransition } from "react"

type StudioWorkbenchProps = {
  countryCode: string
  initialStores: AdminMyshopStoreDTO[]
  themes: AdminThemeReleaseDTO[]
  initialTenantSlug?: string
}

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

  const [draftSettings, setDraftSettings] = useState<ThemeSettings | null>(
    () =>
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

  const syncStoreIntoDraft = (store: AdminMyshopStoreDTO) => {
    if (!store.installation) return
    const nextSettings = structuredClone(store.installation.draft_settings_json)
    const nextSections = structuredClone(store.installation.draft_sections_json)
    setDraftSettings(nextSettings)
    setDraftSections(nextSections)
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
          err instanceof Error ? err.message : "Falha na validacao."
        )
      }
    })
  }

  const handlePublish = () => {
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
          `Tema publicado na revisao #${res.publication.publication_number}.`
        )
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : "Falha ao publicar tema."
        )
      }
    })
  }

  const handleSwitchTheme = (theme: AdminThemeReleaseDTO) => {
    if (!activeStore) return
    setStatusMessage(null)
    setErrorMessage(null)
    startTransition(async () => {
      try {
        await switchStoreThemeAction({
          storeId: activeStore.id,
          theme_id: theme.theme_id,
          theme_version: theme.version,
          publish_immediately: true,
        })
        await refreshState(activeStore.slug)
        router.refresh()
        setStatusMessage(`Tema alterado para ${theme.name}.`)
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : "Falha ao trocar tema."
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
        setStatusMessage("Publicacao restaurada com sucesso.")
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : "Falha ao restaurar versao."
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
        `O nome de loja '${cleanedNewName}' ja esta em uso por '${newNameConflict.name}'. Escolha outro nome para continuar.`
      )
      return
    }
    if (!newSlugValidation || !newSlugValidation.valid) {
      setErrorMessage(
        newSlugValidation?.reason ||
          "Informe um slug valido usando apenas letras minusculas."
      )
      return
    }
    if (newSlugConflict) {
      setErrorMessage(
        `Ja existe uma loja com o slug '/${newSlugValidation.normalized}'.`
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
        <p className="text-sm text-[var(--ms-fg-muted)]">
          Nenhuma loja disponivel no Estudio de Temas.
        </p>
      </div>
    )
  }

  return (
    <div className="content-container py-8 flex flex-col gap-6" data-testid="theme-studio-workbench">
      <div className="flex flex-col small:flex-row small:items-center justify-between gap-4 border-b border-[var(--ms-border-subtle)] pb-5">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--ms-accent)]">
            Mindshop Theme Engine
          </span>
          <h1 className="text-2xl small:text-3xl font-bold tracking-tight text-[var(--ms-fg-primary)]">
            Estudio de Temas Multi-Tenant
          </h1>
          <p className="text-sm text-[var(--ms-fg-muted)] mt-1">
            Personalize tokens, tipografia e hero com validacao WCAG AA e publicacao imediata.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href={`/${activeStore.slug}/${countryCode}?preview=draft`}
            className="px-4 py-2 text-xs font-medium rounded-[var(--ms-radius)] border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-surface)] text-[var(--ms-fg-primary)] hover:border-[var(--ms-fg-primary)] transition-colors"
          >
            Preview Rascunho
          </Link>
          <Link
            href={`/${activeStore.slug}/${countryCode}`}
            className="px-4 py-2 text-xs font-medium rounded-[var(--ms-radius)] border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-surface)] text-[var(--ms-fg-primary)] hover:border-[var(--ms-fg-primary)] transition-colors"
          >
            Ver Loja Ativa
          </Link>
          <button
            type="button"
            disabled={isPending}
            onClick={handleSaveDraft}
            className="px-4 py-2 text-xs font-semibold rounded-[var(--ms-radius)] border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-surface)] text-[var(--ms-fg-primary)] hover:bg-[var(--ms-bg-subtle)] disabled:opacity-50"
          >
            Guardar Rascunho
          </button>
          <button
            type="button"
            disabled={isPending}
            onClick={handlePublish}
            className="px-4 py-2 text-xs font-semibold rounded-[var(--ms-radius)] bg-[var(--ms-accent)] text-[var(--ms-accent-fg)] hover:bg-[var(--ms-accent-hover)] disabled:opacity-50"
          >
            Publicar Tema
          </button>
        </div>
      </div>

      {(statusMessage || errorMessage) && (
        <div
          className={`rounded-[var(--ms-radius)] border px-4 py-3 text-xs font-medium ${
            errorMessage
              ? "border-red-300 bg-red-50 text-red-800"
              : "border-emerald-300 bg-emerald-50 text-emerald-800"
          }`}
        >
          {errorMessage || statusMessage}
        </div>
      )}

      <div className="grid grid-cols-1 small:grid-cols-12 gap-6 items-start">
        {/* Coluna 1: Lojistas e Temas Oficiais */}
        <div className="small:col-span-3 flex flex-col gap-5">
          <div className="rounded-[var(--ms-radius)] border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-surface)] p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--ms-fg-primary)]">
                Lojas ({stores.length})
              </h2>
              <button
                type="button"
                onClick={() => setShowCreateForm((v) => !v)}
                className="text-xs font-medium text-[var(--ms-accent)] hover:underline"
              >
                {showCreateForm ? "Fechar" : "+ Nova loja"}
              </button>
            </div>

            {showCreateForm && (
              <form
                onSubmit={handleCreateStore}
                data-testid="studio-create-store-form"
                className="flex flex-col gap-2.5 p-3 rounded-[var(--ms-radius)] bg-[var(--ms-bg-subtle)] border border-[var(--ms-border-subtle)]"
              >
                <div className="flex flex-col gap-1">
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
                    className="px-2.5 py-1.5 text-xs rounded border border-[var(--ms-border-subtle)] bg-white text-zinc-900"
                  />
                  {newNameConflict && (
                    <p
                      role="alert"
                      data-testid="studio-name-conflict-warning"
                      className="text-[11px] font-medium text-red-700 leading-snug"
                    >
                      O nome &quot;{cleanedNewName}&quot; já está em uso por{" "}
                      &quot;{newNameConflict.name}&quot;. Escolha outro nome para
                      continuar.
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-1">
                  <input
                    type="text"
                    required
                    data-testid="studio-store-slug-input"
                    placeholder="slug-da-loja (apenas minúsculas)"
                    value={newStore.slug}
                    onChange={(e) => {
                      setSlugTouched(true)
                      const nextSlug = e.target.value.replace(/[^a-zA-Z0-9-]/g, "")
                      setNewStore((p) => ({ ...p, slug: nextSlug }))
                    }}
                    className="px-2.5 py-1.5 text-xs rounded border border-[var(--ms-border-subtle)] bg-white text-zinc-900"
                  />
                  {newSlugValidation && !newSlugValidation.valid ? (
                    <div
                      role="alert"
                      data-testid="studio-slug-warning"
                      className="flex flex-col gap-1 text-[11px] text-red-700 leading-snug"
                    >
                      <span>{newSlugValidation.reason}</span>
                      {newSlugValidation.code === "uppercase_not_allowed" &&
                        newSlugValidation.suggested && (
                          <button
                            type="button"
                            data-testid="studio-slug-lowercase-fix"
                            onClick={() =>
                              setNewStore((p) => ({
                                ...p,
                                slug: newSlugValidation.suggested,
                              }))
                            }
                            className="self-start font-semibold text-zinc-900 underline"
                          >
                            Usar em minúsculas ({newSlugValidation.suggested})
                          </button>
                        )}
                    </div>
                  ) : newSlugConflict ? (
                    <p
                      role="alert"
                      data-testid="studio-slug-warning"
                      className="text-[11px] font-medium text-red-700 leading-snug"
                    >
                      O slug &apos;{newStore.slug}&apos; já está em uso.
                    </p>
                  ) : (
                    <span className="text-[10px] text-[var(--ms-fg-muted)]">
                      Nome aceita maiúsculas (CapShop); slug/URL usa apenas minúsculas (capshop).
                    </span>
                  )}
                </div>

                <select
                  value={newStore.theme_id}
                  onChange={(e) =>
                    setNewStore((p) => ({ ...p, theme_id: e.target.value }))
                  }
                  className="px-2.5 py-1.5 text-xs rounded border border-[var(--ms-border-subtle)] bg-white text-zinc-900"
                >
                  {themes.map((t) => (
                    <option key={t.id} value={t.theme_id}>
                      {t.name}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  data-testid="studio-create-store-submit"
                  disabled={isPending || !canCreateStore}
                  className="px-3 py-1.5 text-xs font-semibold rounded bg-[var(--ms-accent)] text-[var(--ms-accent-fg)] disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  Criar Loja
                </button>
              </form>
            )}

            <div className="flex flex-col gap-1">
              <input
                type="search"
                data-testid="studio-store-search"
                value={storeSearch}
                onChange={(e) => setStoreSearch(e.target.value)}
                placeholder="Pesquisar loja (ex: capshop)"
                className="px-2.5 py-1.5 text-xs rounded-[var(--ms-radius)] border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-canvas)] text-[var(--ms-fg-primary)]"
              />
              {/[A-Z]/.test(storeSearch) && (
                <span className="text-[10px] text-[var(--ms-fg-muted)]">
                  Pesquisa aceita minúsculas — na URL use /{storeSearch.trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-")}.
                </span>
              )}
            </div>

            <div className="flex flex-col gap-2">
              {filteredStores.length === 0 ? (
                <p className="text-xs text-[var(--ms-fg-muted)] py-2">
                  Nenhuma loja encontrada para &quot;{storeSearch}&quot;.
                </p>
              ) : (
                filteredStores.map((store) => {
                  const isSelected = store.id === activeStore.id
                  return (
                    <button
                      key={store.id}
                      type="button"
                      onClick={() => handleSelectStore(store)}
                      className={`text-left p-3 rounded-[var(--ms-radius)] border transition-colors ${
                        isSelected
                          ? "border-[var(--ms-accent)] bg-[var(--ms-accent-soft)]"
                          : "border-[var(--ms-border-subtle)] hover:bg-[var(--ms-bg-subtle)]"
                      }`}
                    >
                      <div className="text-xs font-semibold text-[var(--ms-fg-primary)]">
                        {store.name}
                      </div>
                      <div className="text-[11px] text-[var(--ms-fg-muted)] mt-0.5">
                        {store.slug} · {store.installation?.theme_id || "—"}
                      </div>
                    </button>
                  )
                })
              )}
            </div>
          </div>

          <div className="rounded-[var(--ms-radius)] border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-surface)] p-4 flex flex-col gap-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--ms-fg-primary)]">
              Temas Oficiais
            </h2>
            <div className="flex flex-col gap-2">
              {themes.map((theme) => {
                const isActive =
                  activeStore.installation?.theme_id === theme.theme_id
                return (
                  <div
                    key={theme.id}
                    className="p-3 rounded-[var(--ms-radius)] border border-[var(--ms-border-subtle)] flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--ms-fg-primary)]">
                        {theme.name}
                      </span>
                      <span className="text-[10px] text-[var(--ms-fg-muted)]">
                        v{theme.version}
                      </span>
                    </div>
                    {theme.description && (
                      <p className="text-[11px] text-[var(--ms-fg-muted)] leading-snug">
                        {theme.description}
                      </p>
                    )}
                    <button
                      type="button"
                      disabled={isPending || isActive}
                      onClick={() => handleSwitchTheme(theme)}
                      className={`px-3 py-1.5 text-[11px] font-semibold rounded-[var(--ms-radius)] transition-colors ${
                        isActive
                          ? "bg-[var(--ms-bg-subtle)] text-[var(--ms-fg-muted)] cursor-default"
                          : "bg-[var(--ms-accent)] text-[var(--ms-accent-fg)] hover:bg-[var(--ms-accent-hover)]"
                      }`}
                    >
                      {isActive ? "Ativo nesta loja" : "Aplicar tema"}
                    </button>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        {/* Coluna 2: Editor de Rascunho */}
        <div className="small:col-span-5 flex flex-col gap-5">
          <div className="rounded-[var(--ms-radius)] border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-surface)] p-5 flex flex-col gap-4">
            <h2 className="text-sm font-semibold text-[var(--ms-fg-primary)]">
              Identidade & Tipografia
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 text-xs">
                <span className="text-[var(--ms-fg-muted)]">Nome da Marca</span>
                <input
                  type="text"
                  value={draftSettings.brand.store_name}
                  onChange={(e) =>
                    setDraftSettings({
                      ...draftSettings,
                      brand: { ...draftSettings.brand, store_name: e.target.value },
                    })
                  }
                  className="px-3 py-2 rounded-[var(--ms-radius)] border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-canvas)] text-[var(--ms-fg-primary)]"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs">
                <span className="text-[var(--ms-fg-muted)]">Par Tipografico</span>
                <select
                  value={draftSettings.tokens.font_pair}
                  onChange={(e) =>
                    setDraftSettings({
                      ...draftSettings,
                      tokens: {
                        ...draftSettings.tokens,
                        font_pair: e.target.value as ThemeSettings["tokens"]["font_pair"],
                      },
                    })
                  }
                  className="px-3 py-2 rounded-[var(--ms-radius)] border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-canvas)] text-[var(--ms-fg-primary)]"
                >
                  {ALLOWED_FONT_PAIRS.map((pair) => (
                    <option key={pair} value={pair}>
                      {FONT_PAIR_CONFIG[pair].label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
              {(
                [
                  ["bg_canvas", "Canvas"],
                  ["bg_surface", "Superficie"],
                  ["fg_primary", "Texto"],
                  ["accent_primary", "Acento"],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="flex flex-col gap-1 text-xs">
                  <span className="text-[var(--ms-fg-muted)]">{label}</span>
                  <div className="flex items-center gap-2 rounded-[var(--ms-radius)] border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-canvas)] px-2 py-1">
                    <input
                      type="color"
                      value={draftSettings.tokens[key]}
                      onChange={(e) =>
                        setDraftSettings({
                          ...draftSettings,
                          tokens: {
                            ...draftSettings.tokens,
                            [key]: e.target.value,
                          },
                        })
                      }
                      className="h-5 w-6 border-0 bg-transparent p-0 cursor-pointer"
                    />
                    <span className="text-[11px] font-mono text-[var(--ms-fg-primary)]">
                      {draftSettings.tokens[key]}
                    </span>
                  </div>
                </label>
              ))}
            </div>
          </div>

          <div className="rounded-[var(--ms-radius)] border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-surface)] p-5 flex flex-col gap-4">
            <h2 className="text-sm font-semibold text-[var(--ms-fg-primary)]">
              Hero & Banner de Anuncio
            </h2>
            <div className="grid grid-cols-1 gap-3">
              <label className="flex flex-col gap-1 text-xs">
                <span className="text-[var(--ms-fg-muted)]">Layout do Hero</span>
                <select
                  value={draftSettings.hero.layout_variant}
                  onChange={(e) =>
                    setDraftSettings({
                      ...draftSettings,
                      hero: {
                        ...draftSettings.hero,
                        layout_variant: e.target.value as HeroLayoutVariant,
                      },
                    })
                  }
                  className="px-3 py-2 rounded-[var(--ms-radius)] border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-canvas)] text-[var(--ms-fg-primary)]"
                >
                  <option value="full_bleed">Full Bleed</option>
                  <option value="ribbon_card">Ribbon Card</option>
                  <option value="split_showcase">Split Showcase</option>
                </select>
              </label>

              <label className="flex flex-col gap-1 text-xs">
                <span className="text-[var(--ms-fg-muted)]">Titulo Principal</span>
                <input
                  type="text"
                  value={draftSettings.hero.headline}
                  onChange={(e) =>
                    setDraftSettings({
                      ...draftSettings,
                      hero: { ...draftSettings.hero, headline: e.target.value },
                    })
                  }
                  className="px-3 py-2 rounded-[var(--ms-radius)] border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-canvas)] text-[var(--ms-fg-primary)]"
                />
              </label>

              <label className="flex flex-col gap-1 text-xs">
                <span className="text-[var(--ms-fg-muted)]">Subtitulo</span>
                <textarea
                  rows={2}
                  value={draftSettings.hero.subheadline}
                  onChange={(e) =>
                    setDraftSettings({
                      ...draftSettings,
                      hero: { ...draftSettings.hero, subheadline: e.target.value },
                    })
                  }
                  className="px-3 py-2 rounded-[var(--ms-radius)] border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-canvas)] text-[var(--ms-fg-primary)]"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1 text-xs">
                  <span className="text-[var(--ms-fg-muted)]">Texto do CTA</span>
                  <input
                    type="text"
                    value={draftSettings.hero.cta_label}
                    onChange={(e) =>
                      setDraftSettings({
                        ...draftSettings,
                        hero: { ...draftSettings.hero, cta_label: e.target.value },
                      })
                    }
                    className="px-3 py-2 rounded-[var(--ms-radius)] border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-canvas)] text-[var(--ms-fg-primary)]"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs">
                  <span className="text-[var(--ms-fg-muted)]">Texto do Anuncio</span>
                  <input
                    type="text"
                    value={draftSettings.announcement.text}
                    onChange={(e) =>
                      setDraftSettings({
                        ...draftSettings,
                        announcement: {
                          ...draftSettings.announcement,
                          text: e.target.value,
                        },
                      })
                    }
                    className="px-3 py-2 rounded-[var(--ms-radius)] border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-canvas)] text-[var(--ms-fg-primary)]"
                  />
                </label>
              </div>
            </div>
          </div>
        </div>

        {/* Coluna 3: Auditoria WCAG AA & Historico */}
        <div className="small:col-span-4 flex flex-col gap-5">
          <div className="rounded-[var(--ms-radius)] border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-surface)] p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[var(--ms-fg-primary)]">
                Auditoria Mindshop
              </h2>
              <button
                type="button"
                disabled={isPending}
                onClick={handleValidate}
                className="text-xs font-medium text-[var(--ms-accent)] hover:underline"
              >
                Revalidar
              </button>
            </div>

            {report && (
              <>
                <div className="flex items-center justify-between rounded-[var(--ms-radius)] bg-[var(--ms-bg-subtle)] px-3 py-2">
                  <span className="text-xs font-medium text-[var(--ms-fg-primary)]">
                    Score: {report.score}%
                  </span>
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                      report.is_valid
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-red-100 text-red-800"
                    }`}
                  >
                    {report.is_valid ? "Aprovado" : "Bloqueado"}
                  </span>
                </div>

                <ul className="flex flex-col gap-2">
                  {report.checks.map((check) => (
                    <li
                      key={check.code}
                      className="text-xs border border-[var(--ms-border-subtle)] rounded-[var(--ms-radius)] p-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-[var(--ms-fg-primary)]">
                          {check.label}
                        </span>
                        <span
                          className={`text-[10px] font-semibold ${
                            check.passed ? "text-emerald-700" : "text-red-700"
                          }`}
                        >
                          {check.passed ? "OK" : "FALHA"}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--ms-fg-muted)] mt-1">
                        {check.detail}
                      </p>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>

          <div className="rounded-[var(--ms-radius)] border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-surface)] p-5 flex flex-col gap-3">
            <h2 className="text-sm font-semibold text-[var(--ms-fg-primary)]">
              Historico de Publicacoes
            </h2>
            {activeStore.publications.length === 0 ? (
              <p className="text-xs text-[var(--ms-fg-muted)]">
                Nenhuma publicacao registada ainda.
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {activeStore.publications.map((pub) => (
                  <li
                    key={pub.id}
                    className="flex items-center justify-between gap-2 text-xs border border-[var(--ms-border-subtle)] rounded-[var(--ms-radius)] p-2.5"
                  >
                    <div>
                      <div className="font-medium text-[var(--ms-fg-primary)]">
                        #{pub.publication_number} · {pub.theme_id}
                      </div>
                      <div className="text-[11px] text-[var(--ms-fg-muted)]">
                        {pub.published_by}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleRollback(pub.id)}
                      className="px-2.5 py-1 text-[11px] font-medium rounded border border-[var(--ms-border-subtle)] hover:bg-[var(--ms-bg-subtle)]"
                    >
                      Restaurar
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
