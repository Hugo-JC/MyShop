"use client"

import {
  listStudioStateAction,
  provisionTenantStoreAction,
  publishThemeAction,
  rollbackStoreThemeAction,
  saveThemeDraftAction,
  setActiveTenantCookieAction,
  switchStoreThemeAction,
} from "@lib/data/theme-actions"
import type {
  AdminMyshopStoreDTO,
  AdminThemeReleaseDTO,
} from "@lib/data/themes"
import {
  FONT_PAIR_CONFIG,
  FontPairId,
  HeroLayoutVariant,
  SectionInstance,
  ThemeSettings,
} from "@lib/theme-engine/contracts"
import { validateMindshopTheme } from "@lib/theme-engine/validator"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useMemo, useState, useTransition } from "react"

type StudioWorkbenchProps = {
  countryCode: string
  initialStores: AdminMyshopStoreDTO[]
  themes: AdminThemeReleaseDTO[]
  initialTenantSlug?: string
}

const ACCENT_SWATCHES = [
  { label: "Obsidian Noir", hex: "#09090B", hover: "#27272A", fg: "#FFFFFF" },
  { label: "Sky Blue Cobalto", hex: "#2563EB", hover: "#1D4ED8", fg: "#FFFFFF" },
  { label: "Azul Oceano", hex: "#0284C7", hover: "#0369A1", fg: "#FFFFFF" },
  { label: "Ciano Escuro", hex: "#0E7490", hover: "#155E75", fg: "#FFFFFF" },
  { label: "Teste Invalido (Baixo Contraste)", hex: "#BAE6FD", hover: "#7DD3FC", fg: "#FFFFFF" },
]

const HERO_IMAGE_OPTIONS = [
  {
    label: "MyShop Cartoon Monocromatico",
    url: "/images/hero_myshop_abstract_cartoon.jpg",
  },
  {
    label: "Sky Blue Onda Luminosa",
    url: "/images/hero_sky_blue_wave.jpg",
  },
  {
    label: "Sky Blue Campanha",
    url: "/images/hero_sky_blue_campaign_1796807809786.jpg",
  },
  {
    label: "Slate Minimal Editorial",
    url: "/images/hero_slate_minimal_campaign_1796807809547.jpg",
  },
  {
    label: "Mindshop Craft",
    url: "/images/story_mindshop_craft_1796807809700.jpg",
  },
]

export default function StudioWorkbench({
  countryCode,
  initialStores,
  themes,
  initialTenantSlug,
}: StudioWorkbenchProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  const [stores, setStores] = useState<AdminMyshopStoreDTO[]>(initialStores)
  const initialSelected =
    initialStores.find(
      (s) => s.slug.toLowerCase() === (initialTenantSlug || "").toLowerCase()
    ) || initialStores[0]

  const [selectedStoreId, setSelectedStoreId] = useState<string>(
    initialSelected?.id || ""
  )

  const activeStore = useMemo(
    () => stores.find((s) => s.id === selectedStoreId) || stores[0] || null,
    [stores, selectedStoreId]
  )

  const [draftSettings, setDraftSettings] = useState<ThemeSettings | null>(
    activeStore?.installation
      ? structuredClone(activeStore.installation.draft_settings_json)
      : null
  )
  const [draftSections, setDraftSections] = useState<SectionInstance[]>(
    activeStore?.installation
      ? structuredClone(activeStore.installation.draft_sections_json)
      : []
  )

  const [newStoreOpen, setNewStoreOpen] = useState(false)
  const [newStoreForm, setNewStoreForm] = useState({
    name: "",
    slug: "",
    primary_domain: "",
  })
  const [feedback, setFeedback] = useState<{
    type: "success" | "error"
    message: string
  } | null>(null)

  const liveValidation = useMemo(() => {
    if (!draftSettings) return null
    return validateMindshopTheme(draftSettings, draftSections)
  }, [draftSettings, draftSections])

  const syncFromStore = (store: AdminMyshopStoreDTO) => {
    setSelectedStoreId(store.id)
    if (store.installation) {
      setDraftSettings(structuredClone(store.installation.draft_settings_json))
      setDraftSections(structuredClone(store.installation.draft_sections_json))
    }
  }

  const refreshAllStores = async (preferredId?: string) => {
    const state = await listStudioStateAction()
    setStores(state.stores)
    const target =
      state.stores.find((s) => s.id === (preferredId || selectedStoreId)) ||
      state.stores[0]
    if (target) {
      syncFromStore(target)
    }
  }

  const handleSelectTenant = (store: AdminMyshopStoreDTO) => {
    syncFromStore(store)
    setFeedback(null)
    startTransition(async () => {
      await setActiveTenantCookieAction(store.slug)
      router.refresh()
    })
  }

  const handleProvisionStore = (e: React.FormEvent) => {
    e.preventDefault()
    setFeedback(null)
    startTransition(async () => {
      try {
        const res = await provisionTenantStoreAction({
          name: newStoreForm.name,
          slug: newStoreForm.slug,
          primary_domain: newStoreForm.primary_domain,
          theme_id: "obsidian-noir",
          theme_version: "1.0.0",
        })
        await refreshAllStores(res.store.id)
        setNewStoreForm({ name: "", slug: "", primary_domain: "" })
        setNewStoreOpen(false)
        setFeedback({
          type: "success",
          message: `Loja "${res.store.name}" criada com tema padrao Obsidian Noir.`,
        })
        router.refresh()
      } catch (err) {
        setFeedback({
          type: "error",
          message: err instanceof Error ? err.message : "Erro ao criar lojista.",
        })
      }
    })
  }

  const handleSwitchTheme = (themeId: string, themeVersion: string) => {
    if (!activeStore) return
    setFeedback(null)
    startTransition(async () => {
      try {
        await setActiveTenantCookieAction(activeStore.slug)
        await switchStoreThemeAction({
          storeId: activeStore.id,
          theme_id: themeId,
          theme_version: themeVersion,
          publish_immediately: true,
        })
        await refreshAllStores(activeStore.id)
        setFeedback({
          type: "success",
          message: `Tema "${themeId}@${themeVersion}" aplicado preservando a identidade Mindshop.`,
        })
        router.refresh()
      } catch (err) {
        setFeedback({
          type: "error",
          message: err instanceof Error ? err.message : "Falha ao trocar tema.",
        })
      }
    })
  }

  const handleSaveDraft = () => {
    if (!activeStore || !draftSettings) return
    setFeedback(null)
    startTransition(async () => {
      try {
        await saveThemeDraftAction({
          storeId: activeStore.id,
          settings: draftSettings,
          sections: draftSections,
        })
        await refreshAllStores(activeStore.id)
        setFeedback({
          type: "success",
          message: "Rascunho validado pelas regras Mindshop e guardado.",
        })
      } catch (err) {
        setFeedback({
          type: "error",
          message:
            err instanceof Error
              ? err.message
              : "Rascunho bloqueado pelas regras de validacao.",
        })
      }
    })
  }

  const handlePublish = () => {
    if (!activeStore || !draftSettings) return
    setFeedback(null)
    startTransition(async () => {
      try {
        await setActiveTenantCookieAction(activeStore.slug)
        await saveThemeDraftAction({
          storeId: activeStore.id,
          settings: draftSettings,
          sections: draftSections,
        })
        const pubRes = await publishThemeAction(activeStore.id)
        await refreshAllStores(activeStore.id)
        setFeedback({
          type: "success",
          message: `Revisao #${pubRes.publication.publication_number} publicada ao vivo para ${activeStore.name}.`,
        })
        router.refresh()
      } catch (err) {
        setFeedback({
          type: "error",
          message:
            err instanceof Error ? err.message : "Erro ao publicar snapshot.",
        })
      }
    })
  }

  const handleRollback = (publicationId: string, pubNumber: number) => {
    if (!activeStore) return
    setFeedback(null)
    startTransition(async () => {
      try {
        await setActiveTenantCookieAction(activeStore.slug)
        await rollbackStoreThemeAction({
          storeId: activeStore.id,
          publication_id: publicationId,
        })
        await refreshAllStores(activeStore.id)
        setFeedback({
          type: "success",
          message: `Revisao #${pubNumber} restaurada com novo snapshot imutavel.`,
        })
        router.refresh()
      } catch (err) {
        setFeedback({
          type: "error",
          message: err instanceof Error ? err.message : "Erro ao restaurar.",
        })
      }
    })
  }

  if (!activeStore || !draftSettings) {
    return (
      <div className="content-container py-16">
        <p className="text-sm text-[var(--ms-fg-muted)]">
          Nenhuma loja multi-tenant encontrada.
        </p>
      </div>
    )
  }

  const previewFonts =
    FONT_PAIR_CONFIG[draftSettings.tokens.font_pair as FontPairId] ??
    FONT_PAIR_CONFIG["plus-jakarta-dm"]

  return (
    <div className="content-container py-8 small:py-12 flex flex-col gap-8">
      {/* Cabecalho do Estudio Multi-Tenant */}
      <div className="flex flex-col small:flex-row small:items-center justify-between gap-4 pb-6 border-b border-[var(--ms-border-subtle)]">
        <div>
          <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--ms-accent)]">
            Arquitetura Multi-Tenant Mindshop
          </span>
          <h1 className="text-2xl small:text-3xl font-semibold tracking-tight text-[var(--ms-fg-primary)] mt-1">
            Estudio de Temas e Validacao
          </h1>
          <p className="text-sm text-[var(--ms-fg-muted)] mt-1 max-w-2xl">
            Ambiente de pre-visualizacao e testes rapidos. Em producao, a troca
            e publicacao oficial de temas ocorre exclusivamente no painel Medusa
            Admin (/app/themes), preservando o esqueleto Mindshop.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setNewStoreOpen((v) => !v)}
            className="px-4 py-2 text-sm font-medium rounded-[var(--ms-radius)] border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-surface)] text-[var(--ms-fg-primary)] hover:border-[var(--ms-accent)] transition-colors"
            data-testid="studio-new-store-toggle"
          >
            {newStoreOpen ? "Fechar Formulario" : "+ Novo Lojista"}
          </button>
          <Link
            href={`/${countryCode}?tenant=${activeStore.slug}`}
            className="px-4 py-2 text-sm font-semibold rounded-[var(--ms-radius)] bg-[var(--ms-accent)] text-[var(--ms-accent-fg)] hover:bg-[var(--ms-accent-hover)] transition-colors"
            data-testid="studio-open-live-store"
          >
            Ver Loja ao Vivo
          </Link>
        </div>
      </div>

      {/* Seletor rapido de Lojistas (Multi-tenancy) */}
      <div className="flex flex-col gap-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-[var(--ms-fg-muted)]">
          Lojistas Ativos ({stores.length})
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {stores.map((store) => {
            const isSelected = store.id === activeStore.id
            return (
              <button
                key={store.id}
                type="button"
                onClick={() => handleSelectTenant(store)}
                data-testid={`tenant-card-${store.slug}`}
                className={`text-left p-4 rounded-[var(--ms-radius)] border transition-all ${
                  isSelected
                    ? "border-[var(--ms-accent)] bg-[var(--ms-bg-surface)] ring-1 ring-[var(--ms-accent)]"
                    : "border-[var(--ms-border-subtle)] bg-[var(--ms-bg-surface)] hover:border-[var(--ms-fg-muted)]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm text-[var(--ms-fg-primary)] truncate">
                    {store.name}
                  </span>
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-[var(--ms-accent-soft)] text-[var(--ms-fg-primary)] shrink-0">
                    {store.installation?.theme_id || "sky-blue"}
                  </span>
                </div>
                <p className="text-xs text-[var(--ms-fg-muted)] mt-1 truncate">
                  {store.primary_domain} &middot; Rev #
                  {store.installation?.published_revision ?? 1}
                </p>
              </button>
            )
          })}
        </div>
      </div>

      {/* Formulario opcional para criar novo lojista */}
      {newStoreOpen && (
        <form
          onSubmit={handleProvisionStore}
          className="p-5 rounded-[var(--ms-radius)] border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-surface)] grid grid-cols-1 small:grid-cols-4 gap-4 items-end"
          data-testid="studio-new-store-form"
        >
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-[var(--ms-fg-primary)]">
              Nome da Loja
            </label>
            <input
              required
              value={newStoreForm.name}
              onChange={(e) => {
                const name = e.target.value
                const autoSlug = name
                  .toLowerCase()
                  .replace(/[^a-z0-9]+/g, "-")
                  .replace(/^-|-$/g, "")
                setNewStoreForm({
                  name,
                  slug: newStoreForm.slug || autoSlug,
                  primary_domain:
                    newStoreForm.primary_domain ||
                    (autoSlug ? `${autoSlug}.mindshop.local` : ""),
                })
              }}
              placeholder="Ex.: Mar Azul Studio"
              className="px-3 py-2 text-sm rounded border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-canvas)] text-[var(--ms-fg-primary)]"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-[var(--ms-fg-primary)]">
              Slug do Tenant
            </label>
            <input
              required
              value={newStoreForm.slug}
              onChange={(e) =>
                setNewStoreForm({ ...newStoreForm, slug: e.target.value })
              }
              placeholder="mar-azul"
              className="px-3 py-2 text-sm rounded border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-canvas)] text-[var(--ms-fg-primary)]"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-[var(--ms-fg-primary)]">
              Dominio Principal
            </label>
            <input
              required
              value={newStoreForm.primary_domain}
              onChange={(e) =>
                setNewStoreForm({
                  ...newStoreForm,
                  primary_domain: e.target.value,
                })
              }
              placeholder="mar-azul.mindshop.local"
              className="px-3 py-2 text-sm rounded border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-canvas)] text-[var(--ms-fg-primary)]"
            />
          </div>
          <button
            type="submit"
            disabled={isPending}
            className="px-4 py-2 text-sm font-semibold rounded-[var(--ms-radius)] bg-[var(--ms-accent)] text-[var(--ms-accent-fg)] hover:bg-[var(--ms-accent-hover)] disabled:opacity-50"
          >
            Criar com Obsidian Noir
          </button>
        </form>
      )}

      {feedback && (
        <div
          role="status"
          data-testid="studio-feedback"
          className={`px-4 py-3 rounded-[var(--ms-radius)] border text-sm font-medium ${
            feedback.type === "success"
              ? "border-emerald-300 bg-emerald-50 text-emerald-900"
              : "border-rose-300 bg-rose-50 text-rose-900"
          }`}
        >
          {feedback.message}
        </div>
      )}

      {/* Grade Principal: Editor + Troca de Tema (Esquerda) & Preview + Auditoria (Direita) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Coluna Esquerda: Temas Oficiais + Controles Permitidos */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          {/* Troca entre temas oficiais homologados */}
          <section className="p-5 rounded-[var(--ms-radius)] border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-surface)] flex flex-col gap-4">
            <h2 className="text-base font-semibold text-[var(--ms-fg-primary)]">
              1. Catalogo de Temas Oficiais
            </h2>
            <div className="flex flex-col gap-3">
              {themes.map((theme) => {
                const isCurrent =
                  activeStore.installation?.theme_id === theme.theme_id &&
                  activeStore.installation?.theme_version === theme.version
                return (
                  <div
                    key={theme.id}
                    className="flex items-center justify-between gap-3 p-3 rounded border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-canvas)]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {theme.manifest.previewImage && (
                        <img
                          src={theme.manifest.previewImage}
                          alt={theme.name}
                          className="h-11 w-16 rounded object-cover shrink-0 border border-[var(--ms-border-subtle)]"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[var(--ms-fg-primary)] truncate">
                          {theme.name} ({theme.version})
                        </p>
                        <p className="text-xs text-[var(--ms-fg-muted)] line-clamp-2">
                          {theme.description}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isCurrent || isPending}
                      onClick={() =>
                        handleSwitchTheme(theme.theme_id, theme.version)
                      }
                      data-testid={`apply-theme-${theme.theme_id}`}
                      className={`px-3 py-1.5 text-xs font-semibold rounded shrink-0 transition-colors ${
                        isCurrent
                          ? "bg-[var(--ms-bg-subtle)] text-[var(--ms-fg-muted)] cursor-default"
                          : "bg-[var(--ms-accent)] text-[var(--ms-accent-fg)] hover:bg-[var(--ms-accent-hover)]"
                      }`}
                    >
                      {isCurrent ? "Ativo" : "Aplicar"}
                    </button>
                  </div>
                )
              })}
            </div>
          </section>

          {/* Parametros personalizaveis dentro das regras Mindshop */}
          <section className="p-5 rounded-[var(--ms-radius)] border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-surface)] flex flex-col gap-4">
            <h2 className="text-base font-semibold text-[var(--ms-fg-primary)]">
              2. Personalizacao Controlada
            </h2>

            <div className="grid grid-cols-1 gap-3">
              <div>
                <label className="block text-xs font-medium text-[var(--ms-fg-primary)] mb-1">
                  Nome da Marca (max 32 caracteres)
                </label>
                <input
                  value={draftSettings.brand.store_name}
                  onChange={(e) =>
                    setDraftSettings({
                      ...draftSettings,
                      brand: {
                        ...draftSettings.brand,
                        store_name: e.target.value,
                      },
                      footer: {
                        ...draftSettings.footer,
                        copyright_owner: e.target.value,
                      },
                    })
                  }
                  className="w-full px-3 py-2 text-sm rounded border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-canvas)] text-[var(--ms-fg-primary)]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--ms-fg-primary)] mb-1">
                  Faixa de Anuncio Superior (max 80 caracteres)
                </label>
                <input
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
                  className="w-full px-3 py-2 text-sm rounded border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-canvas)] text-[var(--ms-fg-primary)]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--ms-fg-primary)] mb-1">
                  Titulo Principal do Hero (max 72 caracteres)
                </label>
                <input
                  value={draftSettings.hero.headline}
                  onChange={(e) =>
                    setDraftSettings({
                      ...draftSettings,
                      hero: {
                        ...draftSettings.hero,
                        headline: e.target.value,
                      },
                    })
                  }
                  className="w-full px-3 py-2 text-sm rounded border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-canvas)] text-[var(--ms-fg-primary)]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--ms-fg-primary)] mb-1">
                    Botao do Hero
                  </label>
                  <input
                    value={draftSettings.hero.cta_label}
                    onChange={(e) =>
                      setDraftSettings({
                        ...draftSettings,
                        hero: {
                          ...draftSettings.hero,
                          cta_label: e.target.value,
                        },
                      })
                    }
                    className="w-full px-3 py-2 text-sm rounded border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-canvas)] text-[var(--ms-fg-primary)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--ms-fg-primary)] mb-1">
                    Variante do Hero
                  </label>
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
                    className="w-full px-3 py-2 text-sm rounded border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-canvas)] text-[var(--ms-fg-primary)]"
                  >
                    <option value="ribbon_card">Cartao Onda Azul (Sky Blue)</option>
                    <option value="full_bleed">Banner Full-Bleed</option>
                    <option value="split_showcase">Editorial Dividido</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--ms-fg-primary)] mb-1">
                  Imagem da Campanha Hero
                </label>
                <select
                  value={draftSettings.hero.image_url}
                  onChange={(e) =>
                    setDraftSettings({
                      ...draftSettings,
                      hero: {
                        ...draftSettings.hero,
                        image_url: e.target.value,
                      },
                    })
                  }
                  className="w-full px-3 py-2 text-sm rounded border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-canvas)] text-[var(--ms-fg-primary)]"
                >
                  {HERO_IMAGE_OPTIONS.map((img) => (
                    <option key={img.url} value={img.url}>
                      {img.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--ms-fg-primary)] mb-1">
                  Cor de Acento Primaria (Hex WCAG AA)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={
                      /^#[0-9A-Fa-f]{6}$/.test(
                        draftSettings.tokens.accent_primary
                      )
                        ? draftSettings.tokens.accent_primary
                        : "#0284C7"
                    }
                    onChange={(e) => {
                      const hex = e.target.value.toUpperCase()
                      setDraftSettings({
                        ...draftSettings,
                        tokens: {
                          ...draftSettings.tokens,
                          accent_primary: hex,
                          accent_hover: hex,
                          announcement_bg: hex,
                        },
                      })
                    }}
                    className="h-9 w-12 rounded border border-[var(--ms-border-subtle)] cursor-pointer bg-transparent"
                  />
                  <input
                    value={draftSettings.tokens.accent_primary}
                    onChange={(e) => {
                      const val = e.target.value
                      setDraftSettings({
                        ...draftSettings,
                        tokens: {
                          ...draftSettings.tokens,
                          accent_primary: val,
                          accent_hover: val,
                          announcement_bg: val,
                        },
                      })
                    }}
                    className="flex-1 px-3 py-2 text-sm font-mono rounded border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-canvas)] text-[var(--ms-fg-primary)]"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {ACCENT_SWATCHES.map((swatch) => (
                    <button
                      key={swatch.label}
                      type="button"
                      onClick={() =>
                        setDraftSettings({
                          ...draftSettings,
                          tokens: {
                            ...draftSettings.tokens,
                            accent_primary: swatch.hex,
                            accent_hover: swatch.hover,
                            accent_foreground: swatch.fg,
                            announcement_bg: swatch.hex,
                            announcement_fg: swatch.fg,
                          },
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-2 py-1 text-[11px] rounded border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-canvas)] text-[var(--ms-fg-primary)] hover:border-[var(--ms-accent)]"
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full border border-black/10"
                        style={{ backgroundColor: swatch.hex }}
                      />
                      {swatch.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--ms-fg-primary)] mb-1">
                    Par Tipografico
                  </label>
                  <select
                    value={draftSettings.tokens.font_pair}
                    onChange={(e) =>
                      setDraftSettings({
                        ...draftSettings,
                        tokens: {
                          ...draftSettings.tokens,
                          font_pair: e.target.value as FontPairId,
                        },
                      })
                    }
                    className="w-full px-3 py-2 text-sm rounded border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-canvas)] text-[var(--ms-fg-primary)]"
                  >
                    {Object.entries(FONT_PAIR_CONFIG).map(([id, cfg]) => (
                      <option key={id} value={id}>
                        {cfg.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--ms-fg-primary)] mb-1">
                    Raio ({draftSettings.tokens.border_radius_px}px)
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={16}
                    step={2}
                    value={draftSettings.tokens.border_radius_px}
                    onChange={(e) =>
                      setDraftSettings({
                        ...draftSettings,
                        tokens: {
                          ...draftSettings.tokens,
                          border_radius_px: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full mt-2 accent-[var(--ms-accent)]"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2 border-t border-[var(--ms-border-subtle)]">
              <button
                type="button"
                disabled={isPending}
                onClick={handleSaveDraft}
                data-testid="studio-save-draft"
                className="flex-1 px-4 py-2.5 text-sm font-medium rounded-[var(--ms-radius)] border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-canvas)] text-[var(--ms-fg-primary)] hover:border-[var(--ms-accent)] disabled:opacity-50"
              >
                Guardar Rascunho
              </button>
              <button
                type="button"
                disabled={isPending || !liveValidation?.valid}
                onClick={handlePublish}
                data-testid="studio-publish"
                className="flex-1 px-4 py-2.5 text-sm font-semibold rounded-[var(--ms-radius)] bg-[var(--ms-accent)] text-[var(--ms-accent-fg)] hover:bg-[var(--ms-accent-hover)] disabled:opacity-40"
              >
                Publicar ao Vivo
              </button>
            </div>
          </section>

          {/* Historico e Rollback */}
          <section className="p-5 rounded-[var(--ms-radius)] border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-surface)] flex flex-col gap-3">
            <h2 className="text-base font-semibold text-[var(--ms-fg-primary)]">
              3. Historico de Publicacoes
            </h2>
            <div className="flex flex-col gap-2">
              {activeStore.publications.slice(0, 5).map((pub) => (
                <div
                  key={pub.id}
                  className="flex items-center justify-between gap-3 px-3 py-2 rounded border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-canvas)]"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[var(--ms-fg-primary)]">
                      Revisao #{pub.publication_number} &middot; {pub.theme_id}
                    </p>
                    <p className="text-[11px] text-[var(--ms-fg-muted)] truncate">
                      Por {pub.published_by}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() =>
                      handleRollback(pub.id, pub.publication_number)
                    }
                    className="px-2.5 py-1 text-xs font-medium rounded border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-surface)] text-[var(--ms-fg-primary)] hover:border-[var(--ms-accent)]"
                  >
                    Restaurar
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Coluna Direita: Auditoria de Regras Mindshop + Mini-Preview ao Vivo */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          {/* Auditoria Mindshop em tempo real */}
          {liveValidation && (
            <section
              data-testid="studio-validation-panel"
              className="p-5 rounded-[var(--ms-radius)] border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-surface)] flex flex-col gap-4"
            >
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-[var(--ms-fg-primary)]">
                    Auditoria de Identidade Mindshop
                  </h2>
                  <p className="text-xs text-[var(--ms-fg-muted)]">
                    Criterios obrigatorios para aprovar um tema oficial ou
                    customizado.
                  </p>
                </div>
                <span
                  className={`px-3 py-1 rounded text-xs font-bold tabular-nums ${
                    liveValidation.valid
                      ? "bg-emerald-100 text-emerald-900"
                      : "bg-rose-100 text-rose-900"
                  }`}
                >
                  {liveValidation.valid ? "APROVADO" : "BLOQUEADO"} &middot;{" "}
                  {liveValidation.report.score}%
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {liveValidation.report.checks.map((chk) => (
                  <div
                    key={chk.code}
                    className={`p-3 rounded border text-xs ${
                      chk.passed
                        ? "border-emerald-200 bg-emerald-50/60 text-slate-900"
                        : "border-rose-300 bg-rose-50 text-rose-950"
                    }`}
                  >
                    <p className="font-semibold">
                      {chk.passed ? "[OK]" : "[BLOQUEADO]"} {chk.label}
                    </p>
                    <p className="opacity-80 mt-0.5">{chk.detail}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Mini-Preview estrutural instantaneo do Rascunho */}
          <section className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--ms-fg-muted)]">
                Pre-visualizacao Estrutural ({activeStore.name})
              </span>
              <span className="text-xs text-[var(--ms-fg-muted)]">
                Esqueleto Fixo: Banner &rarr; Header 3 Zonas &rarr; Hero &rarr;
                Vitrine &rarr; Rodape
              </span>
            </div>

            <div
              data-testid="studio-live-preview"
              style={{
                backgroundColor: draftSettings.tokens.bg_canvas,
                color: draftSettings.tokens.fg_primary,
                fontFamily: previewFonts.body,
                borderColor: draftSettings.tokens.border_subtle,
                borderRadius: `${draftSettings.tokens.border_radius_px}px`,
              }}
              className="overflow-hidden border shadow-sm"
            >
              {/* Mini Announcement Bar */}
              {draftSettings.announcement.enabled && (
                <div
                  style={{
                    backgroundColor: draftSettings.tokens.announcement_bg,
                    color: draftSettings.tokens.announcement_fg,
                  }}
                  className="px-4 py-1.5 text-center text-[11px] font-medium truncate"
                >
                  {draftSettings.announcement.text}
                </div>
              )}

              {/* Mini 3-Zone Header */}
              <div
                style={{
                  backgroundColor: draftSettings.tokens.bg_surface,
                  borderColor: draftSettings.tokens.border_subtle,
                }}
                className="px-5 h-12 border-b flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-2">
                  <span
                    style={{
                      backgroundColor: draftSettings.tokens.accent_primary,
                      color: draftSettings.tokens.accent_foreground,
                      borderRadius: `${draftSettings.tokens.border_radius_px}px`,
                    }}
                    className="h-6 w-6 inline-flex items-center justify-center text-[10px] font-bold"
                  >
                    {draftSettings.brand.store_name.slice(0, 2).toUpperCase()}
                  </span>
                  <span className="text-xs font-bold uppercase tracking-tight">
                    {draftSettings.brand.store_name}
                  </span>
                </div>
                <div
                  style={{ color: draftSettings.tokens.fg_muted }}
                  className="hidden sm:flex items-center gap-4 text-[11px] font-medium"
                >
                  {draftSettings.header.nav_links.slice(0, 4).map((l) => (
                    <span key={l.label}>{l.label}</span>
                  ))}
                </div>
                <span
                  style={{ color: draftSettings.tokens.fg_muted }}
                  className="text-[11px]"
                >
                  Cart (0)
                </span>
              </div>

              {/* Mini Hero */}
              {draftSettings.hero.layout_variant === "ribbon_card" ? (
                <div className="p-4">
                  <div
                    style={{ borderColor: draftSettings.tokens.border_subtle }}
                    className="relative h-52 overflow-hidden rounded-2xl border bg-white flex items-center justify-center"
                  >
                    <img
                      src={draftSettings.hero.image_url}
                      alt={draftSettings.hero.headline}
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-b from-white/50 via-white/30 to-transparent" />
                    <div className="relative z-10 px-4 text-center flex flex-col items-center gap-2.5 max-w-sm">
                      <h3
                        style={{
                          fontFamily: previewFonts.display,
                          color: draftSettings.tokens.accent_primary,
                        }}
                        className="text-xl font-bold leading-tight"
                      >
                        {draftSettings.hero.headline}
                      </h3>
                      <span
                        style={{
                          backgroundColor: draftSettings.tokens.accent_primary,
                          color: draftSettings.tokens.accent_foreground,
                        }}
                        className="px-4 py-1.5 rounded-full text-xs font-semibold shadow-sm"
                      >
                        {draftSettings.hero.cta_label}
                      </span>
                    </div>
                  </div>
                </div>
              ) : draftSettings.hero.layout_variant === "split_showcase" ? (
                <div className="grid grid-cols-12 gap-4 p-6 items-center">
                  <div className="col-span-6 flex flex-col items-start gap-2">
                    <span
                      style={{ color: draftSettings.tokens.accent_primary }}
                      className="text-[10px] font-semibold uppercase tracking-widest"
                    >
                      {draftSettings.hero.eyebrow}
                    </span>
                    <h3
                      style={{ fontFamily: previewFonts.display }}
                      className="text-lg font-semibold leading-tight"
                    >
                      {draftSettings.hero.headline}
                    </h3>
                    <span
                      style={{
                        backgroundColor: draftSettings.tokens.accent_primary,
                        color: draftSettings.tokens.accent_foreground,
                        borderRadius: `${draftSettings.tokens.border_radius_px}px`,
                      }}
                      className="mt-1 px-3.5 py-1.5 text-xs font-semibold"
                    >
                      {draftSettings.hero.cta_label}
                    </span>
                  </div>
                  <div className="col-span-6 overflow-hidden rounded">
                    <img
                      src={draftSettings.hero.image_url}
                      alt={draftSettings.hero.headline}
                      className="w-full aspect-[16/10] object-cover"
                    />
                  </div>
                </div>
              ) : (
                <div className="relative h-56 overflow-hidden bg-slate-900">
                  <img
                    src={draftSettings.hero.image_url}
                    alt={draftSettings.hero.headline}
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/35 to-transparent" />
                  <div className="relative z-10 h-full flex flex-col justify-end p-6 items-start gap-1.5">
                    <span className="text-[10px] font-semibold uppercase tracking-widest text-sky-200">
                      {draftSettings.hero.eyebrow}
                    </span>
                    <h3
                      style={{ fontFamily: previewFonts.display }}
                      className="text-xl font-semibold text-white leading-tight max-w-md"
                    >
                      {draftSettings.hero.headline}
                    </h3>
                    <span
                      style={{
                        backgroundColor: draftSettings.tokens.accent_primary,
                        color: draftSettings.tokens.accent_foreground,
                        borderRadius: `${draftSettings.tokens.border_radius_px}px`,
                      }}
                      className="mt-1 px-4 py-1.5 text-xs font-semibold"
                    >
                      {draftSettings.hero.cta_label}
                    </span>
                  </div>
                </div>
              )}

              {/* Mini Product Grid Preview */}
              <div className="p-5 grid grid-cols-3 gap-3">
                {["Camiseta Essencial", "Moletom Studio", "Calca Urbana"].map(
                  (title, idx) => (
                    <div
                      key={title}
                      style={{
                        backgroundColor: draftSettings.tokens.bg_surface,
                        borderColor: draftSettings.tokens.border_subtle,
                        borderRadius: `${draftSettings.tokens.border_radius_px}px`,
                      }}
                      className="border p-2.5 flex flex-col gap-2"
                    >
                      <div
                        style={{
                          backgroundColor: draftSettings.tokens.bg_subtle,
                        }}
                        className="aspect-[4/3] rounded"
                      />
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-medium truncate">{title}</span>
                        <span className="font-semibold tabular-nums">
                          &euro;{18 + idx * 6}
                        </span>
                      </div>
                    </div>
                  )
                )}
              </div>

              {/* Mini Footer com assinatura imutavel Mindshop */}
              <div
                style={{
                  backgroundColor: draftSettings.tokens.bg_surface,
                  borderColor: draftSettings.tokens.border_subtle,
                  color: draftSettings.tokens.fg_muted,
                }}
                className="px-5 py-3 border-t flex items-center justify-between text-[11px]"
              >
                <span>
                  &copy; {new Date().getFullYear()}{" "}
                  {draftSettings.footer.copyright_owner}
                </span>
                <span className="font-medium">Powered by Mindshop</span>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
