import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Swatch } from "@medusajs/icons"
import {
  Badge,
  Button,
  Container,
  Drawer,
  FocusModal,
  Heading,
  Input,
  Label,
  Select,
  Text,
  toast,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { sdk } from "../../lib/client"

type ThemeSettingsShape = {
  brand: {
    store_name: string
    logo_url?: string | null
    tagline?: string
  }
  tokens: {
    bg_canvas: string
    bg_surface: string
    bg_subtle: string
    border_subtle: string
    fg_primary: string
    fg_muted: string
    accent_primary: string
    accent_hover: string
    accent_soft: string
    accent_foreground: string
    announcement_bg: string
    announcement_fg: string
    border_radius_px: number
    font_pair: "plus-jakarta-dm" | "outfit-dm" | "playfair-source"
  }
  announcement: {
    enabled: boolean
    text: string
    href?: string
  }
  header: {
    nav_links: { label: string; href: string }[]
    show_search: boolean
  }
  hero: {
    eyebrow: string
    headline: string
    subheadline: string
    cta_label: string
    cta_href: string
    image_url: string
    layout_variant: "ribbon_card" | "full_bleed" | "split_showcase"
  }
  editorial: {
    title: string
    body: string
    image_url: string
  }
  footer: {
    show_mindshop_signature: true
    copyright_owner: string
  }
}

type ValidationCheck = {
  code: string
  category: string
  label: string
  passed: boolean
  detail: string
  severity: "blocking" | "warning"
}

type ValidationReport = {
  is_valid: boolean
  score: number
  checks: ValidationCheck[]
  errors: string[]
}

type AdminThemeRelease = {
  id: string
  theme_id: string
  version: string
  name: string
  description: string | null
}

type AdminPublication = {
  id: string
  publication_number: number
  theme_id: string
  theme_version: string
  published_by: string
  published_at: string
}

type AdminMystoreStore = {
  id: string
  name: string
  slug: string
  status: "active" | "suspended"
  primary_domain: string
  installation: {
    id: string
    theme_id: string
    theme_version: string
    published_revision: number
    settings_json: ThemeSettingsShape
    draft_settings_json: ThemeSettingsShape
    sections_json: Record<string, unknown>[]
    draft_sections_json: Record<string, unknown>[]
    validation_report: ValidationReport | null
  } | null
  publications: AdminPublication[]
}

type BackendHealthResponse = {
  cache: {
    provider: "redis" | "memory"
    memoryEntries: number
  }
  rate_limit: {
    backend: "redis" | "memory"
    activeBuckets: number
    totalRequestsTracked: number
    totalRateLimitedCount: number
  }
  queue: {
    driver: "bullmq-redis" | "in-process"
    queues: {
      name: "theme-snapshots" | "wishlist-analytics" | "cart-recovery"
      waiting: number
      active: number
      completed: number
      failed: number
    }[]
  }
}

const STOREFRONT_BASE_URL =
  import.meta.env.VITE_STOREFRONT_URL || "http://localhost:3000"

const ThemesStudioPage = () => {
  const queryClient = useQueryClient()
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [previewToken, setPreviewToken] = useState<string | null>(null)
  const [previewMode, setPreviewMode] = useState<"published" | "draft">(
    "published"
  )
  const [newStore, setNewStore] = useState({
    name: "",
    slug: "",
    primary_domain: "",
  })
  const [draftSettings, setDraftSettings] =
    useState<ThemeSettingsShape | null>(null)
  const [draftSections, setDraftSections] = useState<
    Record<string, unknown>[]
  >([])
  const [auditReport, setAuditReport] = useState<ValidationReport | null>(null)

  const { data: storesData, isLoading: storesLoading } = useQuery({
    queryKey: ["mystore-stores"],
    queryFn: () =>
      sdk.client.fetch<{ stores: AdminMystoreStore[] }>(
        "/admin/mystore/stores"
      ),
  })

  const { data: themesData } = useQuery({
    queryKey: ["mystore-themes"],
    queryFn: () =>
      sdk.client.fetch<{ themes: AdminThemeRelease[] }>(
        "/admin/mystore/themes"
      ),
  })

  const { data: healthData } = useQuery({
    queryKey: ["mystore-health"],
    queryFn: () =>
      sdk.client.fetch<BackendHealthResponse>("/admin/mystore/health"),
    refetchInterval: 30_000,
  })

  const stores: AdminMystoreStore[] = storesData?.stores ?? []
  const themes: AdminThemeRelease[] = themesData?.themes ?? []
  const activeStore =
    stores.find((s: AdminMystoreStore) => s.id === selectedStoreId) ??
    stores[0] ??
    null

  const createStoreMutation = useMutation({
    mutationFn: (payload: {
      name: string
      slug: string
      primary_domain: string
      theme_id: string
      theme_version: string
    }) =>
      sdk.client.fetch("/admin/mystore/stores", {
        method: "POST",
        body: payload,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["mystore-stores"] })
      toast.success("Loja criada com tema padrao Obsidian Noir")
      setCreateOpen(false)
      setNewStore({ name: "", slug: "", primary_domain: "" })
    },
    onError: (err: Error) => {
      toast.error(err.message || "Falha ao criar loja")
    },
  })

  const switchThemeMutation = useMutation({
    mutationFn: (payload: {
      storeId: string
      theme_id: string
      theme_version: string
    }) =>
      sdk.client.fetch(
        `/admin/mystore/stores/${payload.storeId}/theme/switch`,
        {
          method: "POST",
          body: {
            theme_id: payload.theme_id,
            theme_version: payload.theme_version,
            publish_immediately: true,
          },
        }
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["mystore-stores"] })
      queryClient.invalidateQueries({ queryKey: ["mystore-health"] })
      toast.success("Tema aplicado mantendo a identidade MyStore")
    },
    onError: (err: Error) => {
      toast.error(err.message || "Falha ao trocar tema")
    },
  })

  const validateDraftMutation = useMutation({
    mutationFn: (payload: {
      settings: ThemeSettingsShape
      sections: Record<string, unknown>[]
    }) =>
      sdk.client.fetch<{ valid: boolean; report: ValidationReport }>(
        "/admin/mystore/themes/validate",
        {
          method: "POST",
          body: payload,
        }
      ),
    onSuccess: (res: { valid: boolean; report: ValidationReport }) => {
      setAuditReport(res.report)
    },
  })

  const saveDraftMutation = useMutation({
    mutationFn: (payload: {
      storeId: string
      settings: ThemeSettingsShape
      sections: Record<string, unknown>[]
    }) =>
      sdk.client.fetch<{ report: ValidationReport }>(
        `/admin/mystore/stores/${payload.storeId}/theme/draft`,
        {
          method: "POST",
          body: {
            settings: payload.settings,
            sections: payload.sections,
          },
        }
      ),
    onSuccess: (res: { report: ValidationReport }) => {
      setAuditReport(res.report)
      queryClient.invalidateQueries({ queryKey: ["mystore-stores"] })
      toast.success("Rascunho validado e guardado")
    },
    onError: (err: Error) => {
      toast.error(err.message || "Rascunho rejeitado pelas regras MyStore")
    },
  })

  const publishMutation = useMutation({
    mutationFn: (storeId: string) =>
      sdk.client.fetch(`/admin/mystore/stores/${storeId}/theme/publish`, {
        method: "POST",
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["mystore-stores"] })
      queryClient.invalidateQueries({ queryKey: ["mystore-health"] })
      setPreviewMode("published")
      setPreviewToken(null)
      toast.success("Snapshot publicado para a loja")
      setDrawerOpen(false)
    },
    onError: (err: Error) => {
      toast.error(err.message || "Erro ao publicar tema")
    },
  })

  const rollbackMutation = useMutation({
    mutationFn: (payload: { storeId: string; publication_id: string }) =>
      sdk.client.fetch(
        `/admin/mystore/stores/${payload.storeId}/theme/rollback`,
        {
          method: "POST",
          body: { publication_id: payload.publication_id },
        }
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["mystore-stores"] })
      queryClient.invalidateQueries({ queryKey: ["mystore-health"] })
      toast.success("Versao anterior restaurada com novo snapshot")
    },
    onError: (err: Error) => {
      toast.error(err.message || "Falha ao restaurar versao")
    },
  })

  const previewTokenMutation = useMutation({
    mutationFn: (storeId: string) =>
      sdk.client.fetch<{ preview_token: string }>(
        `/admin/mystore/stores/${storeId}/preview-token`,
        {
          method: "POST",
        }
      ),
    onSuccess: (res: { preview_token: string }) => {
      setPreviewToken(res.preview_token)
      setPreviewMode("draft")
      toast.success("Pre-visualizacao segura de rascunho ativada")
    },
    onError: (err: Error) => {
      toast.error(err.message || "Nao foi possivel gerar token de preview")
    },
  })

  const openEditor = (store: AdminMystoreStore) => {
    if (!store.installation) return
    setDraftSettings(store.installation.draft_settings_json)
    setDraftSections(store.installation.draft_sections_json)
    setAuditReport(store.installation.validation_report)
    setDrawerOpen(true)
  }

  const iframeSrc = activeStore
    ? previewMode === "draft" && previewToken
      ? `${STOREFRONT_BASE_URL}/dk?tenant=${activeStore.slug}&preview=draft&preview_token=${encodeURIComponent(previewToken)}`
      : `${STOREFRONT_BASE_URL}/dk?tenant=${activeStore.slug}`
    : ""

  return (
    <div className="flex flex-col gap-y-4">
      <Container className="divide-y p-0">
        <div className="flex items-center justify-between px-6 py-4">
          <div>
            <Heading level="h1">Estudio de Temas MyStore</Heading>
            <Text size="small" className="text-ui-fg-subtle">
              Gestao multi-tenant com identidade estrutural protegida e
              validacao WCAG AA.
            </Text>
          </div>
          <div className="flex items-center gap-x-2">
            {stores.length > 0 && activeStore && (
              <Select
                value={activeStore.id}
                onValueChange={(value) => {
                  setSelectedStoreId(value)
                  setPreviewMode("published")
                  setPreviewToken(null)
                }}
              >
                <Select.Trigger>
                  <Select.Value placeholder="Selecionar loja" />
                </Select.Trigger>
                <Select.Content>
                  {stores.map((store: AdminMystoreStore) => (
                    <Select.Item key={store.id} value={store.id}>
                      {store.name} ({store.slug})
                    </Select.Item>
                  ))}
                </Select.Content>
              </Select>
            )}
            <Button
              size="small"
              variant="secondary"
              onClick={() => setCreateOpen(true)}
            >
              Nova Loja
            </Button>
          </div>
        </div>

        {storesLoading ? (
          <div className="px-6 py-8">
            <Text size="small" className="text-ui-fg-subtle">
              Carregando lojas e temas...
            </Text>
          </div>
        ) : activeStore ? (
          <div className="grid grid-cols-1 gap-6 px-6 py-6 lg:grid-cols-12">
            <div className="flex flex-col gap-y-4 lg:col-span-5">
              <div className="flex items-center justify-between">
                <div>
                  <Text size="small" weight="plus">
                    {activeStore.name}
                  </Text>
                  <Text size="small" className="text-ui-fg-subtle">
                    {activeStore.primary_domain}
                  </Text>
                </div>
                <Badge color="grey">
                  {activeStore.installation?.theme_id || "obsidian-noir"}@
                  {activeStore.installation?.theme_version || "1.0.0"}
                </Badge>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="small"
                  onClick={() => openEditor(activeStore)}
                  disabled={!activeStore.installation}
                >
                  Personalizar Tema
                </Button>
                <Button
                  size="small"
                  variant="secondary"
                  isLoading={publishMutation.isPending}
                  onClick={() => publishMutation.mutate(activeStore.id)}
                >
                  Publicar Rascunho
                </Button>
                <Button
                  size="small"
                  variant="secondary"
                  isLoading={previewTokenMutation.isPending}
                  onClick={() => {
                    if (previewMode === "draft") {
                      setPreviewMode("published")
                      setPreviewToken(null)
                    } else {
                      previewTokenMutation.mutate(activeStore.id)
                    }
                  }}
                >
                  {previewMode === "draft"
                    ? "Ver Publicado"
                    : "Preview Rascunho"}
                </Button>
              </div>

              <div className="flex flex-col gap-y-2 border-t pt-4">
                <Text size="small" weight="plus">
                  Temas Oficiais Homologados
                </Text>
                {themes.map((theme: AdminThemeRelease) => {
                  const isCurrent =
                    activeStore.installation?.theme_id === theme.theme_id &&
                    activeStore.installation?.theme_version === theme.version
                  return (
                    <div
                      key={theme.id}
                      className="flex items-center justify-between rounded-md border p-3"
                    >
                      <div>
                        <Text size="small" weight="plus">
                          {theme.name} ({theme.version})
                        </Text>
                        <Text size="small" className="text-ui-fg-subtle">
                          {theme.description}
                        </Text>
                      </div>
                      <Button
                        size="small"
                        variant={isCurrent ? "secondary" : "primary"}
                        disabled={isCurrent || switchThemeMutation.isPending}
                        onClick={() =>
                          switchThemeMutation.mutate({
                            storeId: activeStore.id,
                            theme_id: theme.theme_id,
                            theme_version: theme.version,
                          })
                        }
                      >
                        {isCurrent ? "Ativo" : "Aplicar"}
                      </Button>
                    </div>
                  )
                })}
              </div>

              <div className="flex flex-col gap-y-2 border-t pt-4">
                <Text size="small" weight="plus">
                  Historico de Publicacoes Imutaveis
                </Text>
                {activeStore.publications
                  .slice(0, 4)
                  .map((pub: AdminPublication) => (
                    <div
                      key={pub.id}
                      className="flex items-center justify-between rounded-md border px-3 py-2"
                    >
                      <div>
                        <Text size="small" weight="plus">
                          Revisao #{pub.publication_number} - {pub.theme_id}
                        </Text>
                        <Text size="small" className="text-ui-fg-subtle">
                          Por {pub.published_by}
                        </Text>
                      </div>
                      <Button
                        size="small"
                        variant="secondary"
                        disabled={rollbackMutation.isPending}
                        onClick={() =>
                          rollbackMutation.mutate({
                            storeId: activeStore.id,
                            publication_id: pub.id,
                          })
                        }
                      >
                        Restaurar
                      </Button>
                    </div>
                  ))}
              </div>

              {healthData && (
                <div className="flex flex-col gap-y-2 border-t pt-4">
                  <div className="flex items-center justify-between">
                    <Text size="small" weight="plus">
                      Infraestrutura Backend
                    </Text>
                    <Badge color="green">
                      Cache: {healthData.cache.provider} | Filas:{" "}
                      {healthData.queue.driver}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {healthData.queue.queues.map(
                      (q: BackendHealthResponse["queue"]["queues"][number]) => (
                        <div key={q.name} className="rounded-md border p-2">
                          <Text size="xsmall" weight="plus">
                            {q.name}
                          </Text>
                          <Text size="xsmall" className="text-ui-fg-subtle">
                            OK: {q.completed} | Falhas: {q.failed}
                          </Text>
                        </div>
                      )
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-y-2 lg:col-span-7">
              <div className="flex items-center justify-between">
                <Text size="small" weight="plus">
                  Preview ao Vivo por Lojista (
                  {previewMode === "draft" ? "Rascunho Assinado" : "Publicado"})
                </Text>
                <Text size="small" className="text-ui-fg-subtle">
                  Tenant: {activeStore.slug}
                </Text>
              </div>
              <div className="overflow-hidden rounded-lg border bg-ui-bg-subtle">
                <iframe
                  key={`${activeStore.slug}-${activeStore.installation?.published_revision ?? 1}-${previewMode}-${previewToken ?? "pub"}`}
                  title={`Preview ${activeStore.name}`}
                  src={iframeSrc}
                  className="h-[540px] w-full border-0"
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="px-6 py-8">
            <Text size="small" className="text-ui-fg-subtle">
              Nenhuma loja multi-tenant encontrada.
            </Text>
          </div>
        )}
      </Container>

      <FocusModal open={createOpen} onOpenChange={setCreateOpen}>
        <FocusModal.Content>
          <FocusModal.Header>
            <div className="flex items-center justify-end gap-x-2">
              <FocusModal.Close asChild>
                <Button size="small" variant="secondary">
                  Cancelar
                </Button>
              </FocusModal.Close>
              <Button
                size="small"
                isLoading={createStoreMutation.isPending}
                onClick={() =>
                  createStoreMutation.mutate({
                    ...newStore,
                    theme_id: "obsidian-noir",
                    theme_version: "1.0.0",
                  })
                }
              >
                Criar Loja com Obsidian Noir
              </Button>
            </div>
          </FocusModal.Header>
          <FocusModal.Body className="p-6">
            <div className="mx-auto flex max-w-md flex-col gap-y-4">
              <Heading level="h2">Provisionar Novo Lojista</Heading>
              <div className="flex flex-col gap-y-2">
                <Label>Nome da Loja</Label>
                <Input
                  value={newStore.name}
                  onChange={(e) =>
                    setNewStore({ ...newStore, name: e.target.value })
                  }
                  placeholder="Ex.: Mar Azul Studio"
                />
              </div>
              <div className="flex flex-col gap-y-2">
                <Label>Slug do Tenant</Label>
                <Input
                  value={newStore.slug}
                  onChange={(e) =>
                    setNewStore({ ...newStore, slug: e.target.value })
                  }
                  placeholder="mar-azul"
                />
              </div>
              <div className="flex flex-col gap-y-2">
                <Label>Dominio Principal</Label>
                <Input
                  value={newStore.primary_domain}
                  onChange={(e) =>
                    setNewStore({ ...newStore, primary_domain: e.target.value })
                  }
                  placeholder="mar-azul.mystore.local"
                />
              </div>
            </div>
          </FocusModal.Body>
        </FocusModal.Content>
      </FocusModal>

      <Drawer open={drawerOpen} onOpenChange={setDrawerOpen}>
        <Drawer.Content>
          <Drawer.Header>
            <Drawer.Title>Editar Rascunho com Regras MyStore</Drawer.Title>
          </Drawer.Header>
          <Drawer.Body className="flex-1 overflow-auto p-6">
            {draftSettings && (
              <div className="flex flex-col gap-y-4">
                <div className="flex flex-col gap-y-2">
                  <Label>Nome Exibido da Marca</Label>
                  <Input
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
                  />
                </div>
                <div className="flex flex-col gap-y-2">
                  <Label>Faixa de Anuncio (Topo)</Label>
                  <Input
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
                  />
                </div>
                <div className="flex flex-col gap-y-2">
                  <Label>Titulo do Hero</Label>
                  <Input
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
                  />
                </div>
                <div className="flex flex-col gap-y-2">
                  <Label>Cor de Acento Primaria (Hex)</Label>
                  <Input
                    value={draftSettings.tokens.accent_primary}
                    onChange={(e) =>
                      setDraftSettings({
                        ...draftSettings,
                        tokens: {
                          ...draftSettings.tokens,
                          accent_primary: e.target.value,
                          announcement_bg: e.target.value,
                        },
                      })
                    }
                  />
                </div>
                <div className="flex flex-col gap-y-2">
                  <Label>Par Tipografico Homologado</Label>
                  <Select
                    value={draftSettings.tokens.font_pair}
                    onValueChange={(value) =>
                      setDraftSettings({
                        ...draftSettings,
                        tokens: {
                          ...draftSettings.tokens,
                          font_pair:
                            value as ThemeSettingsShape["tokens"]["font_pair"],
                        },
                      })
                    }
                  >
                    <Select.Trigger>
                      <Select.Value />
                    </Select.Trigger>
                    <Select.Content>
                      <Select.Item value="plus-jakarta-dm">
                        Plus Jakarta Sans + DM Sans
                      </Select.Item>
                      <Select.Item value="outfit-dm">
                        Outfit + DM Sans
                      </Select.Item>
                      <Select.Item value="playfair-source">
                        Playfair Display + Source Serif 4
                      </Select.Item>
                    </Select.Content>
                  </Select>
                </div>

                {auditReport && (
                  <div className="flex flex-col gap-y-2 rounded-md border p-3">
                    <div className="flex items-center justify-between">
                      <Text size="small" weight="plus">
                        Auditoria MyStore
                      </Text>
                      <Badge color={auditReport.is_valid ? "green" : "red"}>
                        {auditReport.score}%
                      </Badge>
                    </div>
                    {auditReport.checks.map((chk) => (
                      <div key={chk.code} className="flex flex-col">
                        <Text
                          size="small"
                          className={
                            chk.passed
                              ? "text-ui-fg-base"
                              : "text-ui-fg-error"
                          }
                        >
                          {chk.passed ? "[OK]" : "[BLOQUEADO]"} {chk.label}
                        </Text>
                        <Text size="small" className="text-ui-fg-subtle">
                          {chk.detail}
                        </Text>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </Drawer.Body>
          <Drawer.Footer>
            <div className="flex items-center justify-end gap-x-2">
              <Button
                size="small"
                variant="secondary"
                disabled={!draftSettings || validateDraftMutation.isPending}
                onClick={() => {
                  if (!draftSettings) return
                  validateDraftMutation.mutate({
                    settings: draftSettings,
                    sections: draftSections,
                  })
                }}
              >
                Validar Regras
              </Button>
              <Button
                size="small"
                isLoading={saveDraftMutation.isPending}
                disabled={!activeStore || !draftSettings}
                onClick={() => {
                  if (!activeStore || !draftSettings) return
                  saveDraftMutation.mutate({
                    storeId: activeStore.id,
                    settings: draftSettings,
                    sections: draftSections,
                  })
                }}
              >
                Guardar Rascunho
              </Button>
            </div>
          </Drawer.Footer>
        </Drawer.Content>
      </Drawer>
    </div>
  )
}

export const config = defineRouteConfig({
  label: "Temas",
  icon: Swatch,
})

export default ThemesStudioPage
