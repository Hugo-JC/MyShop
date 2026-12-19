import { FocusModal, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { ExternalLink, Eye, Paintbrush } from "lucide-react"
import { useState } from "react"
import obsidianCover from "../assets/themes/obsidian-noir.jpg"
import skyBlueCover from "../assets/themes/sky-blue.jpg"
import slateMinimalCover from "../assets/themes/slate-minimal.jpg"
import { resolveBundledAdminAssetUrl } from "../lib/bundled-theme-assets"
import { sdk } from "../lib/client"
import {
  STOREFRONT_BASE_URL,
  type AdminMystoreStore,
  type MarketplaceThemeItem,
  type ThemeSettingsShape,
} from "../lib/design-tokens"
import { StatusBadge } from "./shared/status-badge"
import { ThemePreviewCanvas } from "./theme-preview-canvas"
import { Button } from "./ui/button"

type MarketplaceResponse = {
  creator_default: string
  billing_phase: "phase_1_free"
  phase_one_price_aoa: number
  active_store_id: string | null
  active_theme_id: string | null
  items: MarketplaceThemeItem[]
}

const COVER_BY_THEME: Record<string, string> = {
  "obsidian-noir": obsidianCover,
  "sky-blue": skyBlueCover,
  "slate-minimal": slateMinimalCover,
}

type ThemeCatalogPanelProps = {
  activeStore: AdminMystoreStore | null
  onSwitchToEditor: () => void
}

export const ThemeCatalogPanel = ({
  activeStore,
  onSwitchToEditor,
}: ThemeCatalogPanelProps) => {
  const queryClient = useQueryClient()
  const [previewTheme, setPreviewTheme] = useState<MarketplaceThemeItem | null>(
    null
  )

  const { data, isLoading } = useQuery({
    queryKey: ["mystore-marketplace", activeStore?.id ?? ""],
    queryFn: () =>
      sdk.client.fetch<MarketplaceResponse>("/admin/mystore/marketplace", {
        query: activeStore?.id ? { store_id: activeStore.id } : undefined,
      }),
  })

  const applyThemeMutation = useMutation({
    mutationFn: (item: MarketplaceThemeItem) => {
      if (!activeStore) {
        throw new Error(
          "Selecione ou crie uma loja em Configurações antes de aplicar o tema."
        )
      }
      return sdk.client.fetch<{
        ok: boolean
        theme_id: string
        creator_name: string
      }>("/admin/mystore/marketplace/apply", {
        method: "POST",
        body: {
          store_id: activeStore.id,
          theme_id: item.theme_id,
          theme_version: item.version,
          publish_immediately: true,
        },
      })
    },
    onSuccess: (_, item) => {
      toast.success(
        `Tema ${item.name} aplicado e publicado em ${activeStore?.name}.`
      )
      setPreviewTheme(null)
      queryClient.invalidateQueries({ queryKey: ["mystore-marketplace"] })
      queryClient.invalidateQueries({ queryKey: ["mystore-stores"] })
      queryClient.invalidateQueries({ queryKey: ["mystore-admin-overview"] })
      onSwitchToEditor()
    },
    onError: (err: Error) => {
      toast.error(err.message || "Falha ao instalar e aplicar tema.")
    },
  })

  const items = data?.items ?? []

  if (isLoading) {
    return (
      <div className="rounded-[10px] border border-[var(--border-base)] bg-[var(--bg-base)] p-6 text-[13px] text-[var(--fg-subtle)]">
        A carregar catálogo de temas...
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {items.map((item) => {
          const coverSrc =
            COVER_BY_THEME[item.theme_id] ??
            resolveBundledAdminAssetUrl(item.cover_image) ??
            item.cover_image
          const isApplied =
            activeStore?.installation?.theme_id === item.theme_id

          return (
            <article
              key={`${item.theme_id}-${item.version}`}
              className="flex flex-col justify-between overflow-hidden rounded-[10px] border border-[var(--border-base)] bg-[var(--bg-base)]"
            >
              <div>
                <div className="relative aspect-[16/9] w-full overflow-hidden bg-[var(--myshop-surface-subtle)] border-b border-[var(--border-base)]">
                  <img
                    src={coverSrc}
                    alt={item.name}
                    className="h-full w-full object-cover"
                  />
                </div>

                <div className="flex flex-col gap-2.5 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate text-[14px] font-semibold text-[var(--fg-base)]">
                        {item.name}
                      </h3>
                      <p className="text-[12px] text-[var(--fg-muted)] tabular-nums">
                        {item.creator_name} · v{item.version}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      {isApplied ? (
                        <StatusBadge tone="green">Ativo</StatusBadge>
                      ) : (
                        <StatusBadge tone="neutral" dot={false}>
                          <span className="tabular-nums">
                            {item.price_formatted}
                          </span>
                        </StatusBadge>
                      )}
                    </div>
                  </div>

                  <p className="text-[13px] leading-relaxed text-[var(--fg-subtle)]">
                    {item.description}
                  </p>

                  <ul className="flex flex-col gap-1 border-t border-[var(--border-base)] pt-2.5 text-[12px] text-[var(--fg-subtle)]">
                    {item.highlights.slice(0, 3).map((hl) => (
                      <li key={hl}>• {hl}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="flex items-center gap-2 border-t border-[var(--border-base)] bg-[var(--myshop-surface-subtle)] px-4 py-3">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setPreviewTheme(item)}
                >
                  <Eye className="h-3.5 w-3.5" />
                  Pré-visualizar
                </Button>

                {isApplied ? (
                  <Button
                    size="sm"
                    variant="primary"
                    className="flex-1"
                    onClick={onSwitchToEditor}
                  >
                    <Paintbrush className="h-3.5 w-3.5" />
                    Personalizar
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="secondary"
                    className="flex-1"
                    loading={
                      applyThemeMutation.isPending &&
                      applyThemeMutation.variables?.theme_id === item.theme_id
                    }
                    disabled={!activeStore}
                    onClick={() => applyThemeMutation.mutate(item)}
                  >
                    Instalar e aplicar
                  </Button>
                )}
              </div>
            </article>
          )
        })}
      </div>

      {activeStore && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[var(--border-base)] bg-[var(--bg-base)] px-5 py-3.5">
          <p className="text-[13px] text-[var(--fg-subtle)]">
            Loja de destino:{" "}
            <strong className="font-medium text-[var(--fg-base)]">
              {activeStore.name}
            </strong>{" "}
            · Tema ativo:{" "}
            <span className="font-medium text-[var(--fg-base)]">
              {activeStore.installation?.theme_id || "—"}
            </span>
          </p>
          <Button asChild size="sm" variant="secondary">
            <a
              href={`${STOREFRONT_BASE_URL}/${activeStore.slug}/${
                activeStore.default_country_code || "ao"
              }`}
              target="_blank"
              rel="noreferrer"
            >
              Abrir montra
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </Button>
        </div>
      )}

      <FocusModal
        open={Boolean(previewTheme)}
        onOpenChange={(open) => {
          if (!open) setPreviewTheme(null)
        }}
      >
        <FocusModal.Content className="overflow-y-auto">
          <FocusModal.Header>
            <div className="flex w-full items-center justify-between gap-4 pr-6">
              <div>
                <h2 className="text-[15px] font-semibold text-[var(--fg-base)]">
                  {previewTheme?.name} · {previewTheme?.creator_name}
                </h2>
                <p className="text-[12px] text-[var(--fg-subtle)]">
                  Pré-visualização do tema com cabeçalho, hero, coleções e secção editorial.
                </p>
              </div>
              {previewTheme && (
                <Button
                  size="sm"
                  variant="primary"
                  loading={applyThemeMutation.isPending}
                  disabled={
                    !activeStore ||
                    activeStore.installation?.theme_id ===
                      previewTheme.theme_id
                  }
                  onClick={() => applyThemeMutation.mutate(previewTheme)}
                >
                  {activeStore?.installation?.theme_id === previewTheme.theme_id
                    ? "Ativo nesta loja"
                    : `Instalar (${previewTheme.price_formatted})`}
                </Button>
              )}
            </div>
          </FocusModal.Header>
          <FocusModal.Body className="overflow-y-auto bg-[var(--myshop-admin-bg)] p-6">
            {previewTheme?.default_settings ? (
              <ThemePreviewCanvas
                settings={previewTheme.default_settings as ThemeSettingsShape}
                focusSection="all"
                viewport="desktop"
              />
            ) : (
              <div className="rounded-[10px] border border-[var(--border-base)] bg-[var(--bg-base)] p-6 text-[13px] text-[var(--fg-subtle)]">
                Pré-visualização indisponível para este tema.
              </div>
            )}
          </FocusModal.Body>
        </FocusModal.Content>
      </FocusModal>
    </div>
  )
}
