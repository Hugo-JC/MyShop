"use client"

import type { AdminMyshopStoreDTO } from "@lib/data/themes"
import type {
  SectionInstance,
  ThemeSettings,
} from "@lib/theme-engine/contracts"
import StorefrontPreview from "@modules/theme-studio/components/storefront-preview"
import ThemeThumbnail from "@modules/theme-studio/components/theme-thumbnail"
import { colorLuminance } from "@modules/theme-studio/lib/theme-presets"
import type {
  StudioCatalog,
  StudioThemeItem,
} from "@modules/theme-studio/lib/types"
import {
  ArrowUpRight,
  Check,
  Clock3,
  Eye,
  History,
  MoreHorizontal,
  Pencil,
  Plus,
  Sparkles,
} from "lucide-react"
import { useEffect, useMemo, useRef, useState } from "react"

type ThemeOverviewProps = {
  activeStore: AdminMyshopStoreDTO
  items: StudioThemeItem[]
  previewSettings: ThemeSettings
  previewSections: SectionInstance[]
  previewThemeName: string
  catalog?: StudioCatalog | null
  hasDraftDelta: boolean
  applyingThemeId: string | null
  onApplyTheme: (item: StudioThemeItem) => void
  onPreviewTheme: (item: StudioThemeItem) => void
  onEdit: (panel?: "sections" | "theme") => void
  onPreviewLive: () => void
  onPreviewDraft: () => void
  onOpenHistory: () => void
}

type ThemeFilter = "all" | "light" | "dark"

function formatPublishedDate(value?: string | null) {
  if (!value) return "Publicado agora"
  try {
    return new Intl.DateTimeFormat("pt-AO", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(value))
  } catch {
    return "Publicado"
  }
}

export default function ThemeOverview({
  activeStore,
  items,
  previewSettings,
  previewSections,
  previewThemeName,
  catalog = null,
  hasDraftDelta,
  applyingThemeId,
  onApplyTheme,
  onPreviewTheme,
  onEdit,
  onPreviewLive,
  onPreviewDraft,
  onOpenHistory,
}: ThemeOverviewProps) {
  const [filter, setFilter] = useState<ThemeFilter>("all")
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const menuTriggerRef = useRef<HTMLButtonElement>(null)
  const installation = activeStore.installation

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

  const lastPublication = useMemo(() => {
    const list = activeStore.publications ?? []
    if (list.length === 0) return null
    return [...list].sort(
      (a, b) =>
        new Date(b.published_at).getTime() - new Date(a.published_at).getTime()
    )[0]
  }, [activeStore.publications])

  const filteredItems = useMemo(() => {
    if (filter === "all") return items
    return items.filter((item) => {
      const dark =
        colorLuminance(item.default_settings.tokens.bg_canvas) < 0.42
      return filter === "dark" ? dark : !dark
    })
  }, [filter, items])

  const storeAddress = `myshop.ao/${activeStore.slug}`

  return (
    <div className="mx-auto flex w-full max-w-[1180px] flex-col gap-10 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <section aria-label="Tema publicado" className="w-full">
        {installation ? (
          <div className="relative h-[380px] overflow-hidden rounded-[24px] border border-[#E5E5E8] bg-white shadow-[0_10px_35px_-18px_rgba(24,24,27,0.22)] sm:h-[clamp(360px,43vw,530px)] sm:rounded-[28px]">
            <div
              className="pointer-events-none h-full w-full select-none overflow-hidden"
              aria-hidden="true"
            >
              <StorefrontPreview
                settings={previewSettings}
                sections={previewSections}
                catalog={catalog}
                viewport="desktop"
                displayMode="overview"
              />
            </div>

            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 h-[44%] bg-gradient-to-t from-[#111113]/95 via-[#111113]/[0.5] to-transparent"
              aria-hidden="true"
            />

            <div className="absolute inset-x-0 bottom-0 z-20 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3 p-4 sm:p-6 lg:grid-cols-[1fr_auto_1fr]">
              <div className="min-w-0 self-end text-white">
                <p className="truncate text-[15px] font-medium leading-5 tracking-[-0.02em] sm:text-[20px] sm:leading-6">
                  {storeAddress}
                </p>
                <p className="mt-0.5 truncate text-[10.5px] text-white/75 sm:text-[12.5px]">
                  {previewThemeName} · {formatPublishedDate(lastPublication?.published_at)}
                </p>
              </div>

              <div className="hidden justify-self-center lg:block">
                {hasDraftDelta ? (
                  <button
                    type="button"
                    onClick={() => onEdit()}
                    className="inline-flex h-10 max-w-full items-center gap-2 rounded-full bg-white/[0.13] px-3.5 text-[11.5px] font-medium text-white ring-1 ring-inset ring-white/[0.15] backdrop-blur-md transition-colors hover:bg-white/[0.22] sm:px-4 sm:text-[12.5px]"
                  >
                    <Pencil className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">
                      Rascunho por publicar · rever alterações
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                  </button>
                ) : (
                  <span className="inline-flex h-10 items-center gap-2 rounded-full bg-white/[0.11] px-3.5 text-[11.5px] font-medium text-white ring-1 ring-inset ring-white/[0.12] backdrop-blur-md sm:px-4 sm:text-[12.5px]">
                    <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-400/95 text-[#0B2318]">
                      <Check className="h-2.5 w-2.5" strokeWidth={3} />
                    </span>
                    Tema publicado e visível na loja
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 justify-self-end sm:gap-2">
                <button
                  type="button"
                  onClick={() => onEdit()}
                  className="inline-flex h-9 items-center rounded-full bg-white px-3.5 text-[11.5px] font-semibold text-[#18181B] shadow-[0_2px_8px_rgba(0,0,0,0.24)] transition-colors hover:bg-[#F2F2F3] sm:px-4 sm:text-[12.5px]"
                >
                  Editar tema
                </button>

                <div className="relative" ref={menuRef}>
                  <button
                    type="button"
                    ref={menuTriggerRef}
                    aria-label="Mais ações do tema"
                    aria-expanded={menuOpen}
                    onClick={() => setMenuOpen((value) => !value)}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full text-white transition-colors hover:bg-white/[0.15]"
                  >
                    <MoreHorizontal className="h-[19px] w-[19px]" />
                  </button>
                  {menuOpen && (
                    <div className="absolute bottom-11 right-0 z-40 w-58 min-w-[228px] rounded-2xl border border-[#E9E9EC] bg-white p-1.5 text-[#27272A] shadow-[0_20px_55px_-18px_rgba(15,23,42,0.35)]">
                      {[
                        {
                          label: "Pré-visualizar rascunho",
                          icon: Eye,
                          action: onPreviewDraft,
                        },
                        {
                          label: "Histórico de publicações",
                          icon: History,
                          action: onOpenHistory,
                        },
                        {
                          label: "Abrir loja pública",
                          icon: ArrowUpRight,
                          action: onPreviewLive,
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
                            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[12.5px] font-medium transition-colors hover:bg-[#F4F4F5]"
                          >
                            <Icon className="h-3.5 w-3.5 text-[#71717A]" />
                            {item.label}
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex min-h-[320px] flex-col items-center justify-center gap-3 rounded-[28px] border border-dashed border-[#D8D8DD] bg-white px-6 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F3F0FF] text-[#6D4AFF]">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-[#18181B]">
                A sua loja ainda não tem um tema
              </h2>
              <p className="mx-auto mt-1 max-w-md text-[13px] leading-relaxed text-[#71717A]">
                Escolha um tema abaixo para começar. Pode personalizar tudo
                depois, sem perder o catálogo nem a identidade da loja.
              </p>
            </div>
          </div>
        )}
      </section>

      <section
        id="theme-catalog"
        aria-labelledby="discover-themes-title"
        className="flex flex-col gap-5"
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2
              id="discover-themes-title"
              className="text-[18px] font-semibold tracking-[-0.025em] text-[#18181B]"
            >
              Descobrir temas
            </h2>
            <p className="mt-1 text-[12.5px] text-[#71717A]">
              Cada tema é um ponto de partida. A identidade final é sua.
            </p>
          </div>

          <div
            role="group"
            aria-label="Filtrar temas"
            className="flex items-center rounded-full border border-[#E8E8EB] bg-white p-1 shadow-[0_1px_2px_rgba(16,24,40,0.04)]"
          >
            {(
              [
                ["all", "Todos"],
                ["light", "Claros"],
                ["dark", "Escuros"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={filter === value}
                onClick={() => setFilter(value)}
                className={`rounded-full px-3.5 py-1.5 text-[11.5px] font-semibold transition-colors ${
                  filter === value
                    ? "bg-[#18181B] text-white"
                    : "text-[#71717A] hover:text-[#18181B]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 xl:grid-cols-3">
          {filteredItems.map((item) => {
            const isActive = installation?.theme_id === item.theme_id
            const isApplying = applyingThemeId === item.theme_id
            return (
              <article
                key={item.theme_id}
                className="group flex min-w-0 flex-col"
                data-testid={`theme-card-${item.theme_id}`}
              >
                <button
                  type="button"
                  onClick={() => onPreviewTheme(item)}
                  className="relative aspect-[16/10] w-full overflow-hidden rounded-[20px] border border-[#E7E7EA] bg-white text-left shadow-[0_3px_16px_-8px_rgba(24,24,27,0.16)] outline-none transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_16px_40px_-18px_rgba(24,24,27,0.34)] focus-visible:ring-2 focus-visible:ring-[#2F6BFF] focus-visible:ring-offset-2"
                  aria-label={`Pré-visualizar o tema ${item.name}`}
                >
                  <div className="h-full w-full transition-transform duration-500 group-hover:scale-[1.015]">
                    <ThemeThumbnail settings={item.default_settings} />
                  </div>
                  {isActive && (
                    <span className="absolute left-3 top-3 z-10 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-semibold text-[#166534] shadow-sm backdrop-blur">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      Em uso
                    </span>
                  )}
                  <span className="absolute inset-x-0 bottom-0 flex translate-y-2 items-center justify-center pb-4 opacity-0 transition-all duration-200 group-focus-visible:translate-y-0 group-focus-visible:opacity-100 group-hover:translate-y-0 group-hover:opacity-100">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3.5 py-1.5 text-[11px] font-semibold text-[#18181B] shadow-lg backdrop-blur">
                      <Eye className="h-3.5 w-3.5" />
                      Ver tema
                    </span>
                  </span>
                </button>

                <div className="mt-3.5 flex items-start justify-between gap-3 px-0.5">
                  <div className="min-w-0">
                    <h3 className="truncate text-[14px] font-semibold tracking-[-0.015em] text-[#18181B]">
                      {item.name}
                    </h3>
                    <p className="mt-0.5 truncate text-[11.5px] text-[#8A8A94]">
                      da MyShop · {item.highlights[0] || "Tema oficial"}
                    </p>
                  </div>

                  {isActive ? (
                    <button
                      type="button"
                      onClick={() => onEdit("theme")}
                      className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-[#18181B] px-3.5 text-[11.5px] font-semibold text-white transition-colors hover:bg-[#2A2A2E]"
                    >
                      <Pencil className="h-3 w-3" />
                      Personalizar
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={Boolean(applyingThemeId)}
                      onClick={() => onApplyTheme(item)}
                      className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-[#F1F1F3] px-4 text-[11.5px] font-semibold text-[#18181B] transition-colors hover:bg-[#E6E6E9] disabled:cursor-wait disabled:opacity-60"
                    >
                      {isApplying ? (
                        <>
                          <span className="h-3 w-3 animate-spin rounded-full border-[1.5px] border-[#18181B]/30 border-t-[#18181B]" />
                          A aplicar
                        </>
                      ) : (
                        <>
                          <Plus className="h-3.5 w-3.5" strokeWidth={2.4} />
                          Adicionar
                        </>
                      )}
                    </button>
                  )}
                </div>
              </article>
            )
          })}

          {filteredItems.length === 0 && (
            <div className="col-span-full rounded-[20px] border border-dashed border-[#D8D8DD] bg-white px-6 py-10 text-center text-[13px] text-[#71717A]">
              Não há temas {filter === "dark" ? "escuros" : "claros"} no
              catálogo neste momento.
            </div>
          )}

          <article className="flex min-h-[250px] flex-col justify-between rounded-[20px] border border-[#E7E7EA] bg-white p-6 shadow-[0_3px_16px_-10px_rgba(24,24,27,0.14)]">
            <div>
              <div className="flex items-center gap-2.5">
                <div className="flex -space-x-1.5">
                  {["#111214", "#9A4A2A", "#2563EB", "#E8B4F2"].map((color) => (
                    <span
                      key={color}
                      className="h-6 w-6 rounded-full border-2 border-white"
                      style={{ background: color }}
                    />
                  ))}
                </div>
                <span
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#ECECEF] bg-[#FAFAFB] text-[13px] font-semibold text-[#18181B]"
                  style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
                >
                  Aa
                </span>
              </div>
              <h3 className="mt-5 text-[17px] font-semibold leading-snug tracking-[-0.025em] text-[#18181B]">
                Uma identidade só sua
              </h3>
              <p className="mt-2 text-[12.5px] leading-relaxed text-[#71717A]">
                Ajuste paleta, tipografia, cantos e conteúdo. Todas as
                alterações aparecem em tempo real na pré-visualização.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onEdit("theme")}
              className="mt-6 inline-flex h-9 w-fit items-center gap-1.5 rounded-full bg-[#18181B] px-4 text-[11.5px] font-semibold text-white transition-colors hover:bg-[#2A2A2E]"
            >
              Abrir personalização
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </article>
        </div>

        <div className="flex items-center justify-center gap-2 pt-1 text-[11.5px] text-[#8A8A94]">
          <Clock3 className="h-3.5 w-3.5" />
          As alterações são publicadas assim que guardar no editor.
        </div>
      </section>
    </div>
  )
}
