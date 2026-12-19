import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Swatch } from "@medusajs/icons"
import { toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  ExternalLink,
  Eye,
  History,
  Paintbrush,
  RotateCcw,
  Store,
} from "lucide-react"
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
import { Button } from "../../components/ui/button"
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
        subtitle="Gira o tema ativo da sua loja e personalize o visual num editor dedicado."
        secondaryActions={
          <div className="flex flex-wrap items-center gap-2">
            {stores.length > 1 && (
              <div className="w-48">
                <Select
                  value={activeStore?.id ?? ""}
                  onValueChange={handleChangeStore}
                >
                  <SelectTrigger>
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
              <Button asChild size="md" variant="secondary">
                <a href={activeLiveUrl} target="_blank" rel="noreferrer">
                  Abrir montra
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </Button>
            )}
          </div>
        }
        primaryAction={
          activeStore && installation ? (
            <Button
              size="md"
              variant="primary"
              onClick={() => openEditor(activeStore.id)}
            >
              <Paintbrush className="h-4 w-4" />
              Personalizar
            </Button>
          ) : undefined
        }
      />

      {storesLoading ? (
        <ResourceCard>
          <div className="flex flex-col gap-4 md:flex-row md:items-center">
            <Skeleton className="aspect-[16/9] w-full md:w-72 rounded-[8px]" />
            <div className="flex-1 space-y-2.5">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-4 w-72" />
              <Skeleton className="h-9 w-36 mt-2" />
            </div>
          </div>
        </ResourceCard>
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
          {/* Active Theme Summary */}
          <ResourceCard
            title="Tema atual"
            description={`${activeStore.name} (/${activeStore.slug})`}
            action={
              installation ? (
                <StatusBadge tone={hasDraftDelta ? "orange" : "green"}>
                  {hasDraftDelta ? "Alterações por publicar" : "Publicado"}
                </StatusBadge>
              ) : undefined
            }
          >
            {installation ? (
              <div className="flex flex-col gap-5 md:flex-row md:items-center">
                {activeCover && (
                  <div className="aspect-[16/9] w-full shrink-0 overflow-hidden rounded-[8px] border border-[var(--border-base)] bg-[var(--myshop-surface-subtle)] md:w-72">
                    <img
                      src={activeCover}
                      alt={activeThemeName || "Tema atual"}
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}

                <div className="flex min-w-0 flex-1 flex-col gap-3">
                  <div>
                    <h3 className="text-[16px] font-semibold text-[var(--fg-base)]">
                      {activeThemeName}
                    </h3>
                    <p className="mt-1 text-[13px] text-[var(--fg-subtle)] tabular-nums">
                      Revisão publicada #{installation.published_revision}
                      {installation.validation_report
                        ? ` · Auditoria WCAG ${installation.validation_report.score}%`
                        : ""}
                    </p>
                  </div>

                  <p className="max-w-xl text-[13px] text-[var(--fg-subtle)]">
                    O botão Personalizar abre o Theme Editor dedicado, com barra
                    própria, pré-visualização Desktop, Tablet e Telemóvel,
                    inspetor de secções e histórico de sessão (Undo/Redo).
                  </p>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Button
                      size="md"
                      variant="primary"
                      onClick={() => openEditor(activeStore.id)}
                    >
                      <Paintbrush className="h-4 w-4" />
                      Personalizar
                    </Button>
                    <Button
                      size="md"
                      variant="secondary"
                      loading={previewOpening}
                      onClick={handlePreviewDraft}
                    >
                      <Eye className="h-4 w-4" />
                      Pré-visualizar
                    </Button>
                    <Button
                      size="md"
                      variant="secondary"
                      onClick={() => setHistoryOpen(true)}
                    >
                      <History className="h-4 w-4" />
                      Histórico
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              <EmptyState
                icon={<Swatch className="h-5 w-5" />}
                title="Nenhum tema instalado nesta loja"
                description="Selecione um tema no catálogo abaixo para ativar o editor visual."
              />
            )}
          </ResourceCard>

          {/* Themes Catalog */}
          <section className="flex flex-col gap-3">
            <div>
              <h2 className="text-[16px] font-semibold text-[var(--fg-base)]">
                Catálogo de temas
              </h2>
              <p className="mt-0.5 text-[13px] text-[var(--fg-subtle)]">
                Explore, pré-visualize ou aplique um novo tema à loja{" "}
                {activeStore.name}.
              </p>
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
                    <p className="text-[13.5px] font-semibold text-[var(--fg-base)] tabular-nums">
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
  icon: Swatch,
  rank: 2,
})

export default ThemesManagementPage
