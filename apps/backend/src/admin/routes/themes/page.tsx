import { defineRouteConfig } from "@medusajs/admin-sdk"
import { toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  ChevronRight,
  CircleCheck,
  ExternalLink,
  Eye,
  History,
  MoreHorizontal,
  PenLine,
  Palette,
  RotateCcw,
  Store,
} from "../../components/icons"
import { useMemo, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import obsidianCover from "../../assets/themes/obsidian-noir.jpg"
import skyBlueCover from "../../assets/themes/sky-blue.jpg"
import slateMinimalCover from "../../assets/themes/slate-minimal.jpg"
import { ConfirmDialog } from "../../components/shared/confirm-dialog"
import { EmptyState } from "../../components/shared/empty-state"
import { PageHeader } from "../../components/shared/page-header"
import { ResourceCard } from "../../components/shared/resource-card"
import { StatusBadge } from "../../components/shared/status-badge"
import { ThemeCatalogPanel } from "../../components/theme-catalog-panel"
import { ThemeEditorShell } from "../../components/theme-editor-shell"
import { ThemePreviewCanvas } from "../../components/theme-preview-canvas"
import { Button } from "../../components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../../components/ui/dropdown-menu"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "../../components/ui/sheet"
import { Skeleton } from "../../components/ui/skeleton"
import { sdk } from "../../lib/client"
import {
  STOREFRONT_BASE_URL,
  type AdminMystoreStore,
} from "../../lib/design-tokens"
import type { AdminThemeSection } from "../../lib/theme-editor-helpers"

const COVER_BY_THEME: Record<string, string> = {
  "obsidian-noir": obsidianCover,
  "sky-blue": skyBlueCover,
  "slate-minimal": slateMinimalCover,
}

const THEME_LABELS: Record<string, string> = {
  "obsidian-noir": "Obsidian Noir",
  "sky-blue": "Sky Blue",
  "slate-minimal": "Slate Minimal",
}

type PreviewTokenResponse = {
  store_id: string
  slug: string
  preview_token: string
  expires_in_seconds: number
}

const ThemesManagementPage = () => {
  const queryClient = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()
  const [historyOpen, setHistoryOpen] = useState(false)
  const [previewOpening, setPreviewOpening] = useState(false)
  const [rollbackTarget, setRollbackTarget] = useState<{
    id: string
    number: number
  } | null>(null)

  const isEditorMode = searchParams.get("mode") === "editor"
  const paramStoreId = searchParams.get("store")

  const { data: storesData, isLoading: storesLoading } = useQuery({
    queryKey: ["mystore-stores"],
    queryFn: () =>
      sdk.client.fetch<{ stores: AdminMystoreStore[] }>(
        "/admin/mystore/stores"
      ),
  })

  const stores = storesData?.stores ?? []

  const activeStore = useMemo(
    () => stores.find((s) => s.id === paramStoreId) ?? stores[0] ?? null,
    [stores, paramStoreId]
  )

  const rollbackMutation = useMutation({
    mutationFn: (payload: { storeId: string; publicationId: string }) =>
      sdk.client.fetch(
        `/admin/mystore/stores/${payload.storeId}/theme/rollback`,
        {
          method: "POST",
          body: { publication_id: payload.publicationId },
        }
      ),
    onSuccess: () => {
      setRollbackTarget(null)
      setHistoryOpen(false)
      toast.success("Revisão anterior restaurada e publicada.")
      queryClient.invalidateQueries({ queryKey: ["mystore-stores"] })
    },
    onError: (err: Error) => {
      toast.error(err.message || "Falha ao restaurar a revisão.")
    },
  })

  const openEditor = (storeId?: string) => {
    const next = new URLSearchParams(searchParams)
    next.set("mode", "editor")
    if (storeId ?? activeStore?.id) {
      next.set("store", storeId ?? activeStore!.id)
    }
    setSearchParams(next)
  }

  const exitEditor = () => {
    const next = new URLSearchParams(searchParams)
    next.delete("mode")
    setSearchParams(next)
  }

  const handleChangeStore = (storeId: string) => {
    const next = new URLSearchParams(searchParams)
    next.set("store", storeId)
    setSearchParams(next, { replace: true })
  }

  const handlePreviewDraft = async () => {
    if (!activeStore) return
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

  const installation = activeStore?.installation ?? null
  const activeThemeName = installation
    ? THEME_LABELS[installation.theme_id] || installation.theme_id
    : null
  const activeCover = installation
    ? COVER_BY_THEME[installation.theme_id] ?? obsidianCover
    : null
  const hasDraftDelta = useMemo(() => {
    if (!installation) return false
    return (
      JSON.stringify(installation.draft_settings_json) !==
        JSON.stringify(installation.settings_json) ||
      JSON.stringify(installation.draft_sections_json) !==
        JSON.stringify(installation.sections_json)
    )
  }, [installation])
  const heroSections = useMemo<AdminThemeSection[]>(() => {
    const raw = installation?.sections_json
    if (!raw) return []
    const list = Array.isArray(raw) ? raw : raw.items ?? []
    return list as unknown as AdminThemeSection[]
  }, [installation])
  const lastPublication = activeStore?.publications?.length
    ? [...activeStore.publications].sort(
        (a, b) =>
          new Date(b.published_at).getTime() -
          new Date(a.published_at).getTime()
      )[0]
    : null

  // Dedicated fullscreen Theme Editor mode (no main admin sidebar)
  if (isEditorMode && activeStore) {
    return (
      <ThemeEditorShell
        stores={stores}
        activeStore={activeStore}
        onChangeStore={handleChangeStore}
        onExit={exitEditor}
        onOpenCatalog={exitEditor}
      />
    )
  }

  const activeLiveUrl = activeStore
    ? `${STOREFRONT_BASE_URL}/${activeStore.slug}/${activeStore.default_country_code || "ao"}`
    : STOREFRONT_BASE_URL

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Temas"
        icon={<Palette className="h-4 w-4" />}
        secondaryActions={
          <div className="flex flex-wrap items-center gap-2">
            {stores.length > 1 && (
              <div className="w-48">
                <Select
                  value={activeStore?.id ?? ""}
                  onValueChange={handleChangeStore}
                >
                  <SelectTrigger aria-label="Selecionar loja">
                    <SelectValue placeholder="Selecionar loja" />
                  </SelectTrigger>
                  <SelectContent>
                    {stores.map((store) => (
                      <SelectItem key={store.id} value={store.id}>
                        {store.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {activeStore && (
              <Button
                size="md"
                variant="secondary"
                loading={previewOpening}
                onClick={handlePreviewDraft}
              >
                Pré-visualizar loja
              </Button>
            )}

            {activeStore && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button size="icon" variant="secondary" className="h-9 w-9" aria-label="Mais ações">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem asChild>
                    <a href={activeLiveUrl} target="_blank" rel="noreferrer">
                      <ExternalLink className="h-3.5 w-3.5" />
                      Abrir montra
                    </a>
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setHistoryOpen(true)}>
                    <History className="h-3.5 w-3.5" />
                    Histórico de publicações
                  </DropdownMenuItem>
                  {installation && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onSelect={() => openEditor(activeStore.id)}>
                        <PenLine className="h-3.5 w-3.5" />
                        Personalizar tema
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        }
      />

      {storesLoading ? (
        <Skeleton className="h-[clamp(300px,42vw,520px)] w-full rounded-[16px]" />
      ) : !activeStore ? (
        <ResourceCard>
          <EmptyState
            icon={<Store className="h-5 w-5" />}
            title="Nenhuma loja configurada"
            description="Crie ou sincronize a sua primeira loja nas Configurações para instalar e personalizar temas."
            secondaryAction={
              <Button asChild variant="primary" size="md">
                <Link to="/settings/stores">Gerir lojas</Link>
              </Button>
            }
          />
        </ResourceCard>
      ) : (
        <>
          {/* Active theme hero — live storefront preview framed like the reference */}
          {installation ? (
            <div className="relative overflow-hidden rounded-[16px] bg-[var(--myshop-surface)] shadow-[var(--elevation-card-rest)]">
              <div
                className="pointer-events-none relative h-[clamp(300px,42vw,520px)] w-full select-none overflow-hidden [&_[data-theme-preview-canvas]>div]:!max-w-none [&_[data-theme-preview-canvas]>div]:!rounded-none [&_[data-theme-preview-canvas]>div]:!shadow-none"
                aria-hidden="true"
              >
                {installation.settings_json ? (
                  <ThemePreviewCanvas
                    settings={installation.settings_json}
                    sections={heroSections}
                    focusSection="all"
                    viewport="desktop"
                    inspectorEnabled={false}
                  />
                ) : (
                  activeCover && (
                    <img
                      src={activeCover}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  )
                )}
              </div>

              {/* Bottom fade + info bar */}
              <div
                className="pointer-events-none absolute inset-x-0 bottom-0 h-[46%] bg-gradient-to-t from-[rgba(38,38,38,0.94)] via-[rgba(38,38,38,0.55)] to-transparent"
                aria-hidden="true"
              />
              <div className="absolute inset-x-0 bottom-0 grid grid-cols-1 items-end gap-3 p-5 sm:p-6 lg:grid-cols-[1fr_auto_1fr]">
                <div className="min-w-0 text-white">
                  <p className="font-display truncate text-[20px] font-medium leading-7 tracking-[-0.01em] sm:text-[22px]">
                    myshop.ao/{activeStore.slug}
                  </p>
                  <p className="mt-0.5 truncate text-[13px] text-white/80 tabular-nums">
                    {activeThemeName} · Revisão #{installation.published_revision}
                    {lastPublication
                      ? ` · Publicado: ${new Date(
                          lastPublication.published_at
                        ).toLocaleString("pt-AO", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}`
                      : ""}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    hasDraftDelta ? openEditor(activeStore.id) : setHistoryOpen(true)
                  }
                  className="inline-flex h-10 items-center gap-2 justify-self-start rounded-[14px] bg-white/[0.14] px-4 text-[13.5px] font-medium text-white ring-1 ring-inset ring-white/15 backdrop-blur-md transition-colors hover:bg-white/[0.22] lg:justify-self-center cursor-pointer"
                >
                  {hasDraftDelta ? (
                    <PenLine className="h-4 w-4 opacity-90" />
                  ) : (
                    <CircleCheck className="h-4 w-4 opacity-90" />
                  )}
                  {hasDraftDelta
                    ? "Rascunho por publicar — rever alterações"
                    : "Tema publicado e visível na loja"}
                  <ChevronRight className="h-4 w-4 opacity-80" />
                </button>

                <div className="flex items-center gap-2 lg:justify-self-end">
                  <button
                    type="button"
                    onClick={() => openEditor(activeStore.id)}
                    className="inline-flex h-9 items-center rounded-[10px] bg-white px-4 text-[13.5px] font-[550] text-[#1a1a1a] shadow-[0_1px_2px_rgba(0,0,0,0.25)] transition-colors hover:bg-[#f1f1f1] cursor-pointer"
                  >
                    Editar tema
                  </button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        aria-label="Mais ações do tema"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] text-white transition-colors hover:bg-white/15 cursor-pointer"
                      >
                        <MoreHorizontal className="h-5 w-5" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={handlePreviewDraft}>
                        <Eye className="h-3.5 w-3.5" />
                        Pré-visualizar rascunho
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => setHistoryOpen(true)}>
                        <History className="h-3.5 w-3.5" />
                        Histórico de publicações
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem asChild>
                        <a href={activeLiveUrl} target="_blank" rel="noreferrer">
                          <ExternalLink className="h-3.5 w-3.5" />
                          Abrir montra
                        </a>
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            </div>
          ) : (
            <ResourceCard>
              <EmptyState
                icon={<Palette className="h-5 w-5" />}
                title="Nenhum tema instalado nesta loja"
                description="Selecione um tema no catálogo abaixo para ativar o editor visual."
              />
            </ResourceCard>
          )}

          {/* Themes Catalog */}
          <section className="flex flex-col gap-4 pt-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="font-display text-[17px] font-medium tracking-[-0.01em] text-[var(--myshop-text-strong)]">
                  Descobrir temas
                </h2>
                <p className="mt-0.5 text-[13px] text-[var(--fg-subtle)]">
                  Explore, pré-visualize ou aplique um novo tema à loja{" "}
                  {activeStore.name}.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button asChild size="md" variant="outline">
                  <a href={activeLiveUrl} target="_blank" rel="noreferrer">
                    Abrir montra
                  </a>
                </Button>
                {installation && (
                  <Button size="md" variant="outline" onClick={() => openEditor(activeStore.id)}>
                    <PenLine className="h-3.5 w-3.5" />
                    Personalizar
                  </Button>
                )}
              </div>
            </div>

            <ThemeCatalogPanel
              activeStore={activeStore}
              onSwitchToEditor={() => openEditor(activeStore.id)}
            />
          </section>
        </>
      )}

      {/* Publication History Drawer */}
      <Sheet open={historyOpen} onOpenChange={setHistoryOpen}>
        <SheetContent side="right">
          <SheetHeader>
            <SheetTitle>Histórico de publicações</SheetTitle>
            <SheetDescription>
              Restaure qualquer revisão publicada anteriormente para{" "}
              {activeStore?.name ?? "esta loja"}.
            </SheetDescription>
          </SheetHeader>

          <div className="min-h-0 flex-1 overflow-y-auto divide-y divide-[var(--border-base)]">
            {activeStore?.publications?.length ? (
              activeStore.publications.map((pub) => (
                <div
                  key={pub.id}
                  className="flex items-start justify-between gap-3 px-5 py-4"
                >
                  <div>
                    <p className="font-display text-[13.5px] font-medium text-[var(--myshop-text-strong)] tabular-nums">
                      Revisão #{pub.publication_number}
                    </p>
                    <p className="text-[12.5px] text-[var(--fg-subtle)]">
                      {THEME_LABELS[pub.theme_id] || pub.theme_id}
                    </p>
                    <p className="mt-0.5 text-[12px] text-[var(--fg-muted)] tabular-nums">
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
              ))
            ) : (
              <EmptyState
                icon={<History className="h-5 w-5" />}
                title="Sem revisões publicadas"
                description="Ainda não existem revisões publicadas para esta loja."
              />
            )}
          </div>
        </SheetContent>
      </Sheet>

      <ConfirmDialog
        open={Boolean(rollbackTarget)}
        onOpenChange={(open) => {
          if (!open) setRollbackTarget(null)
        }}
        title={`Restaurar Revisão #${rollbackTarget?.number ?? ""}?`}
        description="O rascunho atual e a loja pública serão atualizados para esta versão."
        confirmLabel="Restaurar revisão"
        cancelLabel="Cancelar"
        loading={rollbackMutation.isPending}
        onConfirm={() => {
          if (activeStore && rollbackTarget) {
            rollbackMutation.mutate({
              storeId: activeStore.id,
              publicationId: rollbackTarget.id,
            })
          }
        }}
      />
    </div>
  )
}

export const config = defineRouteConfig({
  label: "Temas",
  icon: Palette,
  rank: 2,
})

export default ThemesManagementPage
