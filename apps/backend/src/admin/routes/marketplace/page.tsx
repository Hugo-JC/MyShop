import { defineRouteConfig } from "@medusajs/admin-sdk"
import {
  ArrowUpRightOnBox,
  BuildingStorefront,
  CheckCircleSolid,
  Eye,
  Swatch,
} from "@medusajs/icons"
import {
  Button,
  Container,
  FocusModal,
  Heading,
  Select,
  Text,
  toast,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import obsidianCover from "../../assets/themes/obsidian-noir.jpg"
import skyBlueCover from "../../assets/themes/sky-blue.jpg"
import slateMinimalCover from "../../assets/themes/slate-minimal.jpg"
import { ThemePreviewCanvas } from "../../components/theme-preview-canvas"
import { sdk } from "../../lib/client"
import {
  STOREFRONT_BASE_URL,
  type MarketplaceThemeItem,
  type ThemeSettingsShape,
} from "../../lib/design-tokens"

type MarketplaceResponse = {
  creator_default: string
  billing_phase: "phase_1_free"
  phase_one_price_aoa: number
  active_store_id: string | null
  active_theme_id: string | null
  items: MarketplaceThemeItem[]
  stores: {
    id: string
    name: string
    slug: string
    status: "active" | "suspended"
    active_theme_id: string | null
    active_theme_version: string | null
    published_revision: number
  }[]
}

const COVER_BY_THEME: Record<string, string> = {
  "obsidian-noir": obsidianCover,
  "sky-blue": skyBlueCover,
  "slate-minimal": slateMinimalCover,
}

const MarketplacePage = () => {
  const queryClient = useQueryClient()
  const [selectedStoreId, setSelectedStoreId] = useState<string>("")
  const [previewTheme, setPreviewTheme] = useState<MarketplaceThemeItem | null>(
    null
  )

  const { data, isLoading } = useQuery({
    queryKey: ["mystore-marketplace", selectedStoreId],
    queryFn: () =>
      sdk.client.fetch<MarketplaceResponse>("/admin/mystore/marketplace", {
        query: selectedStoreId ? { store_id: selectedStoreId } : undefined,
      }),
  })

  const stores = data?.stores ?? []
  const targetStore = useMemo(
    () =>
      stores.find((s) => s.id === selectedStoreId) ??
      stores[0] ??
      null,
    [stores, selectedStoreId]
  )

  const applyThemeMutation = useMutation({
    mutationFn: (item: MarketplaceThemeItem) => {
      if (!targetStore) {
        throw new Error("Crie ou selecione uma loja antes de aplicar o tema.")
      }
      return sdk.client.fetch<{
        ok: boolean
        theme_id: string
        creator_name: string
      }>("/admin/mystore/marketplace/apply", {
        method: "POST",
        body: {
          store_id: targetStore.id,
          theme_id: item.theme_id,
          theme_version: item.version,
          publish_immediately: true,
        },
      })
    },
    onSuccess: (res, item) => {
      toast.success(
        `Aderência concluída: ${item.name} publicado imediatamente em ${targetStore?.name}.`
      )
      setPreviewTheme(null)
      queryClient.invalidateQueries({ queryKey: ["mystore-marketplace"] })
      queryClient.invalidateQueries({ queryKey: ["mystore-stores"] })
      queryClient.invalidateQueries({ queryKey: ["mystore-admin-overview"] })
    },
    onError: (err: Error) => {
      toast.error(err.message || "Falha ao aderir e aplicar tema.")
    },
  })

  const items = data?.items ?? []

  return (
    <div className="flex flex-col gap-6 rounded-3xl bg-[#FAF9F7] p-6">
      <Container className="rounded-3xl border-0 bg-white p-7 shadow-[0_4px_30px_-10px_rgba(24,24,27,0.06)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <Text size="xsmall" className="font-medium text-[#6B7280]">
              Catálogo Oficial · Criador padrão {data?.creator_default ?? "Hugo J.S Capolo"}
            </Text>
            <Heading
              level="h1"
              className="mt-1 text-2xl font-semibold tracking-tight text-[#1A1C20]"
            >
              Marketplace de Temas MyShop
            </Heading>
            <Text size="small" className="mt-1.5 leading-relaxed text-[#5A606D]">
              Explore temas prontos para produção com validação WCAG AA e
              personalização estilo Shopify. Na Fase 1, todos os temas oficiais
              estão disponíveis gratuitamente (0 Kz) para aderência imediata.
            </Text>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {stores.length > 0 && (
              <div className="w-56">
                <Select
                  value={targetStore?.id ?? ""}
                  onValueChange={(value) => setSelectedStoreId(value)}
                >
                  <Select.Trigger className="rounded-xl bg-[#F6F6F4]">
                    <Select.Value placeholder="Loja de destino" />
                  </Select.Trigger>
                  <Select.Content>
                    {stores.map((store) => (
                      <Select.Item key={store.id} value={store.id}>
                        {store.name} (/{store.slug})
                      </Select.Item>
                    ))}
                  </Select.Content>
                </Select>
              </div>
            )}

            <Link to="/themes">
              <Button size="small" variant="secondary" className="rounded-xl">
                <Swatch className="h-3.5 w-3.5" />
                Abrir Personalizador
              </Button>
            </Link>
          </div>
        </div>
      </Container>

      {isLoading ? (
        <Container className="rounded-3xl border-0 bg-white p-8">
          <Text size="small" className="text-[#5A606D]">
            A carregar catálogo de temas...
          </Text>
        </Container>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => {
            const coverSrc = COVER_BY_THEME[item.theme_id] ?? item.cover_image
            const isApplied = targetStore?.active_theme_id === item.theme_id

            return (
              <Container
                key={`${item.theme_id}-${item.version}`}
                className="flex flex-col justify-between overflow-hidden rounded-3xl border-0 bg-white p-0 shadow-[0_4px_30px_-10px_rgba(24,24,27,0.06)]"
              >
                <div>
                  {/* Cover image */}
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#F6F6F4]">
                    <img
                      src={coverSrc}
                      alt={item.name}
                      className="h-full w-full object-cover transition-transform duration-300 hover:scale-[1.03]"
                    />
                    {isApplied && (
                      <div className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-xl bg-white/95 px-2.5 py-1 text-xs font-medium text-[#059669] shadow-xs">
                        <CheckCircleSolid className="h-3.5 w-3.5" />
                        Aplicado
                      </div>
                    )}
                  </div>

                  {/* Body */}
                  <div className="flex flex-col gap-3 p-6">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <Text size="xsmall" className="text-[#6B7280]">
                          Por {item.creator_name}
                        </Text>
                        <Heading
                          level="h2"
                          className="mt-0.5 text-lg font-semibold text-[#1A1C20]"
                        >
                          {item.name}
                        </Heading>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-semibold tabular-nums text-[#059669]">
                          {item.price_formatted}
                        </div>
                        <Text size="xsmall" className="text-[11px] text-[#6B7280]">
                          v{item.version}
                        </Text>
                      </div>
                    </div>

                    <Text
                      size="small"
                      className="leading-relaxed text-[#5A606D]"
                    >
                      {item.description}
                    </Text>

                    <div className="rounded-2xl bg-[#F6F6F4] p-3.5">
                      <ul className="flex flex-col gap-1 text-xs text-[#5A606D]">
                        {item.highlights.slice(0, 3).map((hl) => (
                          <li key={hl} className="flex items-center gap-2">
                            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#1F2937]" />
                            <span>{hl}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>

                {/* Footer Actions */}
                <div className="flex items-center justify-between gap-2.5 px-6 pb-6">
                  <Button
                    size="small"
                    variant="secondary"
                    className="rounded-xl"
                    onClick={() => setPreviewTheme(item)}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Pré-visualizar
                  </Button>

                  <Button
                    size="small"
                    className="flex-1 rounded-xl bg-[#1F2937] text-white hover:bg-[#111827]"
                    isLoading={
                      applyThemeMutation.isPending &&
                      applyThemeMutation.variables?.theme_id === item.theme_id
                    }
                    disabled={!targetStore || isApplied}
                    onClick={() => applyThemeMutation.mutate(item)}
                  >
                    {isApplied ? "Aplicado nesta loja" : "Aderir e Aplicar"}
                  </Button>
                </div>
              </Container>
            )
          })}
        </div>
      )}

      {targetStore && (
        <Container className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-0 bg-white p-5">
          <div className="flex items-center gap-2.5">
            <BuildingStorefront className="h-4 w-4 text-[#5A606D]" />
            <Text size="small" className="text-[#5A606D]">
              Loja selecionada:{" "}
              <strong className="font-medium text-[#1A1C20]">
                {targetStore.name}
              </strong>{" "}
              (tema atual:{" "}
              <span className="font-medium text-[#1A1C20]">
                {targetStore.active_theme_id || "—"}
              </span>
              )
            </Text>
          </div>
          <a
            href={`${STOREFRONT_BASE_URL}/${targetStore.slug}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:underline"
          >
            <span>Abrir montra em tempo real</span>
            <ArrowUpRightOnBox className="h-3.5 w-3.5" />
          </a>
        </Container>
      )}

      {/* Isolated Element Preview Modal */}
      <FocusModal
        open={Boolean(previewTheme)}
        onOpenChange={(open) => {
          if (!open) setPreviewTheme(null)
        }}
      >
        <FocusModal.Content className="overflow-y-auto bg-[#FAF9F7]">
          <FocusModal.Header>
            <div className="flex w-full items-center justify-between pr-6">
              <div>
                <Heading level="h2" className="text-base font-semibold text-[#1A1C20]">
                  {previewTheme?.name} · Por{" "}
                  {previewTheme?.creator_name ?? "Hugo J.S Capolo"}
                </Heading>
                <Text size="xsmall" className="text-[#5A606D]">
                  Prévia isolada dos elementos principais (Cabeçalho, Hero,
                  Badges e Cartões em Kwanza).
                </Text>
              </div>
              {previewTheme && (
                <Button
                  size="small"
                  className="rounded-xl bg-[#1F2937] text-white hover:bg-[#111827]"
                  isLoading={applyThemeMutation.isPending}
                  disabled={
                    !targetStore ||
                    targetStore.active_theme_id === previewTheme.theme_id
                  }
                  onClick={() => applyThemeMutation.mutate(previewTheme)}
                >
                  {targetStore?.active_theme_id === previewTheme.theme_id
                    ? "Aplicado nesta loja"
                    : `Aderir (${previewTheme.price_formatted}) e Aplicar`}
                </Button>
              )}
            </div>
          </FocusModal.Header>
          <FocusModal.Body className="p-6">
            {previewTheme?.default_settings ? (
              <ThemePreviewCanvas
                settings={previewTheme.default_settings as ThemeSettingsShape}
                focusSection="all"
                viewport="desktop"
              />
            ) : (
              <Container className="rounded-2xl border-0 bg-white p-6">
                <Text size="small" className="text-[#5A606D]">
                  Pré-visualização visual disponível assim que os presets forem
                  carregados.
                </Text>
              </Container>
            )}
          </FocusModal.Body>
        </FocusModal.Content>
      </FocusModal>
    </div>
  )
}

export const config = defineRouteConfig({
  label: "Marketplace",
  icon: Swatch,
  rank: 2,
})

export default MarketplacePage
