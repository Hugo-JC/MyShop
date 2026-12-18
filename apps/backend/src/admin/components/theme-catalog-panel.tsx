import { ArrowUpRightOnBox, Eye, Swatch } from "@medusajs/icons"
import {
  Badge,
  Button,
  Container,
  FocusModal,
  Heading,
  StatusBadge,
  Text,
  toast,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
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
import { ThemePreviewCanvas } from "./theme-preview-canvas"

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
      <Container className="p-6">
        <Text size="small" className="text-ui-fg-subtle">
          A carregar catálogo oficial de temas...
        </Text>
      </Container>
    )
  }

  return (
    <div className="flex flex-col gap-y-3">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {items.map((item) => {
          const coverSrc =
            COVER_BY_THEME[item.theme_id] ??
            resolveBundledAdminAssetUrl(item.cover_image) ??
            item.cover_image
          const isApplied =
            activeStore?.installation?.theme_id === item.theme_id

          return (
            <Container
              key={`${item.theme_id}-${item.version}`}
              className="flex flex-col justify-between divide-y overflow-hidden p-0"
            >
              <div>
                <div className="bg-ui-bg-subtle relative aspect-[16/9] w-full overflow-hidden">
                  <img
                    src={coverSrc}
                    alt={item.name}
                    className="h-full w-full object-cover"
                  />
                </div>

                <div className="flex flex-col gap-2.5 p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Heading level="h2">{item.name}</Heading>
                      <Text size="xsmall" className="text-ui-fg-muted">
                        Por {item.creator_name} · v{item.version}
                      </Text>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <Badge size="2xsmall" color="green" className="tabular-nums">
                        {item.price_formatted}
                      </Badge>
                      {isApplied && (
                        <StatusBadge color="green">Ativo</StatusBadge>
                      )}
                    </div>
                  </div>

                  <Text size="small" className="text-ui-fg-subtle">
                    {item.description}
                  </Text>

                  <ul className="border-ui-border-base text-ui-fg-subtle flex flex-col gap-1 border-t pt-2.5 text-xs">
                    {item.highlights.slice(0, 3).map((hl) => (
                      <li key={hl}>• {hl}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="flex items-center gap-2 px-5 py-3.5">
                <Button
                  size="small"
                  variant="secondary"
                  onClick={() => setPreviewTheme(item)}
                >
                  <Eye />
                  Pré-visualizar
                </Button>

                {isApplied ? (
                  <Button
                    size="small"
                    variant="secondary"
                    className="flex-1"
                    onClick={onSwitchToEditor}
                  >
                    <Swatch />
                    Personalizar Tema
                  </Button>
                ) : (
                  <Button
                    size="small"
                    variant="primary"
                    className="flex-1"
                    isLoading={
                      applyThemeMutation.isPending &&
                      applyThemeMutation.variables?.theme_id === item.theme_id
                    }
                    disabled={!activeStore}
                    onClick={() => applyThemeMutation.mutate(item)}
                  >
                    Instalar e Aplicar
                  </Button>
                )}
              </div>
            </Container>
          )
        })}
      </div>

      {activeStore && (
        <Container className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
          <Text size="small" className="text-ui-fg-subtle">
            Loja de destino:{" "}
            <strong className="text-ui-fg-base font-medium">
              {activeStore.name}
            </strong>{" "}
            · tema atual:{" "}
            <span className="text-ui-fg-base font-medium">
              {activeStore.installation?.theme_id || "—"}
            </span>
          </Text>
          <a
            href={`${STOREFRONT_BASE_URL}/${activeStore.slug}/${
              activeStore.default_country_code || "ao"
            }`}
            target="_blank"
            rel="noreferrer"
          >
            <Button size="small" variant="secondary">
              Abrir Montra
              <ArrowUpRightOnBox />
            </Button>
          </a>
        </Container>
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
                <Heading level="h2">
                  {previewTheme?.name} · {previewTheme?.creator_name}
                </Heading>
                <Text size="xsmall" className="text-ui-fg-subtle">
                  Pré-visualização do tema com cabeçalho, hero, catálogo AOA e
                  secção editorial.
                </Text>
              </div>
              {previewTheme && (
                <Button
                  size="small"
                  variant="primary"
                  isLoading={applyThemeMutation.isPending}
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
          <FocusModal.Body className="bg-ui-bg-subtle overflow-y-auto p-6">
            {previewTheme?.default_settings ? (
              <ThemePreviewCanvas
                settings={previewTheme.default_settings as ThemeSettingsShape}
                focusSection="all"
                viewport="desktop"
              />
            ) : (
              <Container className="p-6">
                <Text size="small" className="text-ui-fg-subtle">
                  Pré-visualização indisponível para este tema.
                </Text>
              </Container>
            )}
          </FocusModal.Body>
        </FocusModal.Content>
      </FocusModal>
    </div>
  )
}
