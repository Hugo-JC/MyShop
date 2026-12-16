import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ArrowUpRightOnBox, Swatch } from "@medusajs/icons"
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
  sales_channel_id?: string | null
  default_country_code?: string | null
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

const RESERVED_SLUGS = new Set([
  "myshop",
  "mystore",
  "lndpage",
  "loja-nao-encontrada",
  "not-found",
  "admin",
  "api",
  "app",
  "auth",
  "checkout",
  "login",
  "register",
  "dashboard",
  "account",
  "settings",
])

function slugifyAdminInput(raw: string): string {
  const clean = raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
  if (!clean) return ""
  return RESERVED_SLUGS.has(clean) ? `loja-${clean}` : clean
}

function normalizeAdminNameKey(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, " ")
}

function validateAdminSlug(raw: string): {
  valid: boolean
  reason: string | null
  hasUppercase: boolean
  suggested: string
} {
  const trimmed = raw.trim()
  const suggested = slugifyAdminInput(trimmed)
  if (!trimmed) {
    return {
      valid: false,
      reason: "Informe o slug da rota em letras minusculas.",
      hasUppercase: false,
      suggested,
    }
  }
  if (/[A-Z]/.test(trimmed)) {
    return {
      valid: false,
      reason: `O slug/URL aceita apenas letras minusculas (ex: ${suggested || "capshop"}). O nome da loja pode ter maiusculas (ex: CapShop), mas a URL e pesquisa usam minusculas.`,
      hasUppercase: true,
      suggested,
    }
  }
  if (RESERVED_SLUGS.has(trimmed)) {
    return {
      valid: false,
      reason: `O slug '${trimmed}' e reservado pela plataforma MyShop.`,
      hasUppercase: false,
      suggested: suggested || "loja-comercial",
    }
  }
  if (
    trimmed.length < 2 ||
    trimmed.length > 48 ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(trimmed)
  ) {
    return {
      valid: false,
      reason:
        "Use apenas letras minusculas, numeros e hifens internos (2 a 48 caracteres).",
      hasUppercase: false,
      suggested,
    }
  }
  return {
    valid: true,
    reason: null,
    hasUppercase: false,
    suggested: trimmed,
  }
}

const STOREFRONT_BASE_URL =
  import.meta.env.VITE_STOREFRONT_URL || "http://localhost:3000"

const ThemesStudioPage = () => {
  const queryClient = useQueryClient()
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [previewToken, setPreviewToken] = useState<string | null>(null)
  const [previewMode, setPreviewMode] = useState<"published" | "draft">(
    "published"
  )
  const [slugTouched, setSlugTouched] = useState(false)
  const [storeSearchQuery, setStoreSearchQuery] = useState("")
  const [newStore, setNewStore] = useState({
    name: "",
    slug: "",
    primary_domain: "",
    default_country_code: "dk",
  })
  const [editStoreForm, setEditStoreForm] = useState({
    name: "",
    slug: "",
    primary_domain: "",
    default_country_code: "dk",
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

  const normalizedSearch = storeSearchQuery.trim().toLowerCase()
  const filteredStores = normalizedSearch
    ? stores.filter(
        (store) =>
          store.name.toLowerCase().includes(normalizedSearch) ||
          store.slug.toLowerCase().includes(normalizedSearch)
      )
    : stores

  const createCleanName = newStore.name.trim().replace(/\s+/g, " ")
  const createNameConflict = createCleanName
    ? stores.find(
        (s) => normalizeAdminNameKey(s.name) === normalizeAdminNameKey(createCleanName)
      ) ?? null
    : null
  const createSlugValidation = validateAdminSlug(newStore.slug)
  const createSlugConflict =
    createSlugValidation.valid &&
    stores.some((s) => s.slug.toLowerCase() === newStore.slug.trim())
  const canSubmitCreate =
    createCleanName.length >= 2 &&
    !createNameConflict &&
    createSlugValidation.valid &&
    !createSlugConflict &&
    newStore.primary_domain.trim().length >= 3

  const editCleanName = editStoreForm.name.trim().replace(/\s+/g, " ")
  const editNameConflict =
    activeStore && editCleanName
      ? stores.find(
          (s) =>
            s.id !== activeStore.id &&
            normalizeAdminNameKey(s.name) === normalizeAdminNameKey(editCleanName)
        ) ?? null
      : null
  const editSlugValidation = validateAdminSlug(editStoreForm.slug)
  const editSlugConflict =
    Boolean(activeStore) &&
    editSlugValidation.valid &&
    stores.some(
      (s) =>
        s.id !== activeStore!.id &&
        s.slug.toLowerCase() === editStoreForm.slug.trim()
    )
  const canSubmitEdit =
    Boolean(activeStore) &&
    editCleanName.length >= 2 &&
    !editNameConflict &&
    editSlugValidation.valid &&
    !editSlugConflict &&
    editStoreForm.primary_domain.trim().length >= 3

  const createStoreMutation = useMutation({
    mutationFn: (payload: {
      name: string
      slug: string
      primary_domain: string
      default_country_code: string
      theme_id: string
      theme_version: string
    }) =>
      sdk.client.fetch<{ store?: AdminMystoreStore }>("/admin/mystore/stores", {
        method: "POST",
        body: payload,
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["mystore-stores"] })
      if (res?.store?.id) {
        setSelectedStoreId(res.store.id)
      }
      toast.success("Loja criada com rota dedicada e tema Obsidian Noir")
      setCreateOpen(false)
      setSlugTouched(false)
      setNewStore({
        name: "",
        slug: "",
        primary_domain: "",
        default_country_code: "dk",
      })
    },
    onError: (err: Error) => {
      toast.error(err.message || "Falha ao criar loja")
    },
  })

  const editStoreMutation = useMutation({
    mutationFn: (payload: {
      storeId: string
      name: string
      slug: string
      primary_domain: string
      default_country_code: string
    }) =>
      sdk.client.fetch(`/admin/mystore/stores/${payload.storeId}`, {
        method: "PATCH",
        body: {
          name: payload.name,
          slug: payload.slug,
          primary_domain: payload.primary_domain,
          default_country_code: payload.default_country_code,
        },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["mystore-stores"] })
      toast.success("Dados da loja sincronizados com backend e painel Admin")
      setEditOpen(false)
    },
    onError: (err: Error) => {
      toast.error(err.message || "Falha ao atualizar loja")
    },
  })

  const toggleStatusMutation = useMutation({
    mutationFn: (payload: { storeId: string; status: "active" | "suspended" }) =>
      sdk.client.fetch(`/admin/mystore/stores/${payload.storeId}/status`, {
        method: "POST",
        body: { status: payload.status },
      }),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["mystore-stores"] })
      toast.success(
        vars.status === "active"
          ? "Loja reativada com sucesso"
          : "Loja suspensa temporariamente"
      )
    },
    onError: (err: Error) => {
      toast.error(err.message || "Falha ao atualizar status da loja")
    },
  })

  const syncStoresMutation = useMutation({
    mutationFn: () =>
      sdk.client.fetch<{
        synced_count: number
        created_count: number
        updated_count: number
        channel_repaired_count: number
      }>("/admin/mystore/stores/sync", {
        method: "POST",
      }),
    onSuccess: (summary) => {
      queryClient.invalidateQueries({ queryKey: ["mystore-stores"] })
      toast.success(
        `Sincronizacao concluida (${summary.synced_count} lojas verificadas)`
      )
    },
    onError: (err: Error) => {
      toast.error(err.message || "Falha ao sincronizar lojas")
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
      toast.success("Tema aplicado mantendo a identidade MyShop")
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
      toast.error(err.message || "Rascunho rejeitado pelas regras MyShop")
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

  const openEditStore = (store: AdminMystoreStore) => {
    setEditStoreForm({
      name: store.name,
      slug: store.slug,
      primary_domain: store.primary_domain,
      default_country_code: store.default_country_code || "dk",
    })
    setEditOpen(true)
  }

  const activeCountryCode = activeStore?.default_country_code || "dk"
  const canonicalPath = activeStore
    ? `/${activeStore.slug}/${activeCountryCode}`
    : ""
  const canonicalFullUrl = activeStore
    ? `${STOREFRONT_BASE_URL}${canonicalPath}`
    : ""

  const iframeSrc = activeStore
    ? previewMode === "draft" && previewToken
      ? `${canonicalFullUrl}?preview=draft&preview_token=${encodeURIComponent(previewToken)}`
      : canonicalFullUrl
    : ""

  return (
    <div className="flex flex-col gap-y-4">
      <Container className="divide-y p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
          <div>
            <Heading level="h1">Estudio de Temas e Lojas MyShop</Heading>
            <Text size="small" className="text-ui-fg-subtle">
              Gestao multi-tenant com rotas dedicadas por loja, canais isolados
              e validacao WCAG AA.
            </Text>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {stores.length > 0 && activeStore && (
              <>
                <Input
                  size="small"
                  value={storeSearchQuery}
                  onChange={(e) => setStoreSearchQuery(e.target.value)}
                  placeholder="Pesquisar loja (ex: capshop)"
                  className="w-48"
                />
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
                    {filteredStores.length > 0 ? (
                      filteredStores.map((store: AdminMystoreStore) => (
                        <Select.Item key={store.id} value={store.id}>
                          {store.name} (/{store.slug})
                        </Select.Item>
                      ))
                    ) : (
                      <div className="px-3 py-2 text-xs text-ui-fg-subtle">
                        Nenhuma loja para &quot;{storeSearchQuery}&quot;
                      </div>
                    )}
                  </Select.Content>
                </Select>
              </>
            )}
            <Button
              size="small"
              variant="secondary"
              isLoading={syncStoresMutation.isPending}
              onClick={() => syncStoresMutation.mutate()}
            >
              Sincronizar Lojas
            </Button>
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
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Text size="small" weight="plus">
                      {activeStore.name}
                    </Text>
                    <Badge
                      color={activeStore.status === "active" ? "green" : "red"}
                    >
                      {activeStore.status === "active" ? "Ativa" : "Suspensa"}
                    </Badge>
                  </div>
                  <Text size="small" className="text-ui-fg-subtle truncate">
                    Rota: {canonicalPath} · {activeStore.primary_domain}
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
                <Button
                  size="small"
                  variant="secondary"
                  onClick={() => openEditStore(activeStore)}
                >
                  Editar Loja
                </Button>
                <Button
                  size="small"
                  variant="secondary"
                  isLoading={toggleStatusMutation.isPending}
                  onClick={() =>
                    toggleStatusMutation.mutate({
                      storeId: activeStore.id,
                      status:
                        activeStore.status === "active"
                          ? "suspended"
                          : "active",
                    })
                  }
                >
                  {activeStore.status === "active" ? "Suspender" : "Ativar"}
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
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Text size="small" weight="plus">
                  Preview ao Vivo por Lojista (
                  {previewMode === "draft" ? "Rascunho Assinado" : "Publicado"})
                </Text>
                <div className="flex items-center gap-3">
                  <Text size="small" className="text-ui-fg-subtle">
                    Rota: {canonicalPath}
                  </Text>
                  <a
                    href={canonicalFullUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-ui-fg-interactive hover:underline"
                  >
                    <span>Abrir loja</span>
                    <ArrowUpRightOnBox className="h-3.5 w-3.5" />
                  </a>
                </div>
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
                disabled={!canSubmitCreate || createStoreMutation.isPending}
                onClick={() => {
                  if (createNameConflict) {
                    toast.error(
                      `O nome '${createCleanName}' ja esta em uso por '${createNameConflict.name}'.`
                    )
                    return
                  }
                  if (!createSlugValidation.valid) {
                    toast.error(createSlugValidation.reason || "Slug invalido.")
                    return
                  }
                  if (createSlugConflict) {
                    toast.error(
                      `O slug '/${newStore.slug}' ja esta em uso por outra loja.`
                    )
                    return
                  }
                  createStoreMutation.mutate({
                    ...newStore,
                    name: createCleanName,
                    slug: newStore.slug.trim(),
                    theme_id: "obsidian-noir",
                    theme_version: "1.0.0",
                  })
                }}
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
                  onChange={(e) => {
                    const name = e.target.value
                    const autoSlug = slugifyAdminInput(name)
                    setNewStore((prev) => ({
                      ...prev,
                      name,
                      slug: slugTouched ? prev.slug : autoSlug,
                      primary_domain: slugTouched
                        ? prev.primary_domain
                        : autoSlug
                          ? `${autoSlug}.myshop.local`
                          : "",
                    }))
                  }}
                  placeholder="Ex.: CapShop"
                />
                {createNameConflict ? (
                  <Text size="xsmall" className="text-ui-fg-error" role="alert">
                    O nome &quot;{createCleanName}&quot; ja esta em uso por{" "}
                    &quot;{createNameConflict.name}&quot;. Escolha outro nome para
                    continuar.
                  </Text>
                ) : (
                  <Text size="xsmall" className="text-ui-fg-subtle">
                    Pode usar maiusculas no nome exibido (ex: CapShop). Cada
                    loja deve ter um nome exclusivo.
                  </Text>
                )}
              </div>
              <div className="flex flex-col gap-y-2">
                <Label>
                  Slug da Rota (/{newStore.slug ? newStore.slug.toLowerCase() : "capshop"})
                </Label>
                <Input
                  value={newStore.slug}
                  onChange={(e) => {
                    setSlugTouched(true)
                    const nextSlug = e.target.value.replace(/[^a-zA-Z0-9-]/g, "")
                    const lowerSlug = nextSlug.toLowerCase()
                    setNewStore((prev) => ({
                      ...prev,
                      slug: nextSlug,
                      primary_domain: lowerSlug
                        ? `${lowerSlug}.myshop.local`
                        : prev.primary_domain,
                    }))
                  }}
                  placeholder="capshop (apenas minusculas)"
                />
                {!createSlugValidation.valid && newStore.slug.length > 0 ? (
                  <div className="flex flex-col gap-1" role="alert">
                    <Text size="xsmall" className="text-ui-fg-error">
                      {createSlugValidation.reason}
                    </Text>
                    {createSlugValidation.hasUppercase &&
                      createSlugValidation.suggested && (
                        <button
                          type="button"
                          onClick={() =>
                            setNewStore((prev) => ({
                              ...prev,
                              slug: createSlugValidation.suggested,
                              primary_domain: `${createSlugValidation.suggested}.myshop.local`,
                            }))
                          }
                          className="self-start text-xs font-medium text-ui-fg-interactive hover:underline"
                        >
                          Usar em minusculas ({createSlugValidation.suggested})
                        </button>
                      )}
                  </div>
                ) : createSlugConflict ? (
                  <Text size="xsmall" className="text-ui-fg-error" role="alert">
                    O slug &apos;{newStore.slug}&apos; ja esta em uso por outra
                    loja.
                  </Text>
                ) : (
                  <Text size="xsmall" className="text-ui-fg-subtle">
                    Na URL e na pesquisa aceita apenas minusculas (ex: /capshop).
                    O slug reservado &apos;myshop&apos; e bloqueado.
                  </Text>
                )}
              </div>
              <div className="flex flex-col gap-y-2">
                <Label>Dominio Principal</Label>
                <Input
                  value={newStore.primary_domain}
                  onChange={(e) =>
                    setNewStore({ ...newStore, primary_domain: e.target.value })
                  }
                  placeholder="mar-azul-studio.myshop.local"
                />
              </div>
              <div className="flex flex-col gap-y-2">
                <Label>Pais Padrao (ISO 2 letras)</Label>
                <Input
                  value={newStore.default_country_code}
                  maxLength={2}
                  onChange={(e) =>
                    setNewStore({
                      ...newStore,
                      default_country_code: e.target.value
                        .toLowerCase()
                        .slice(0, 2),
                    })
                  }
                  placeholder="dk"
                />
              </div>
            </div>
          </FocusModal.Body>
        </FocusModal.Content>
      </FocusModal>

      <FocusModal open={editOpen} onOpenChange={setEditOpen}>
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
                isLoading={editStoreMutation.isPending}
                disabled={!canSubmitEdit || editStoreMutation.isPending}
                onClick={() => {
                  if (!activeStore) return
                  if (editNameConflict) {
                    toast.error(
                      `O nome '${editCleanName}' ja esta em uso por '${editNameConflict.name}'.`
                    )
                    return
                  }
                  if (!editSlugValidation.valid) {
                    toast.error(editSlugValidation.reason || "Slug invalido.")
                    return
                  }
                  if (editSlugConflict) {
                    toast.error(
                      `O slug '/${editStoreForm.slug}' ja esta em uso.`
                    )
                    return
                  }
                  editStoreMutation.mutate({
                    storeId: activeStore.id,
                    ...editStoreForm,
                    name: editCleanName,
                    slug: editStoreForm.slug.trim(),
                  })
                }}
              >
                Guardar e Sincronizar
              </Button>
            </div>
          </FocusModal.Header>
          <FocusModal.Body className="p-6">
            <div className="mx-auto flex max-w-md flex-col gap-y-4">
              <Heading level="h2">Editar Dados da Loja</Heading>
              <div className="flex flex-col gap-y-2">
                <Label>Nome da Loja</Label>
                <Input
                  value={editStoreForm.name}
                  onChange={(e) =>
                    setEditStoreForm({
                      ...editStoreForm,
                      name: e.target.value,
                    })
                  }
                />
                {editNameConflict && (
                  <Text size="xsmall" className="text-ui-fg-error" role="alert">
                    O nome &quot;{editCleanName}&quot; ja esta em uso por{" "}
                    &quot;{editNameConflict.name}&quot;. Escolha outro nome.
                  </Text>
                )}
              </div>
              <div className="flex flex-col gap-y-2">
                <Label>Slug da Rota (/{editStoreForm.slug.toLowerCase()})</Label>
                <Input
                  value={editStoreForm.slug}
                  onChange={(e) =>
                    setEditStoreForm({
                      ...editStoreForm,
                      slug: e.target.value.replace(/[^a-zA-Z0-9-]/g, ""),
                    })
                  }
                />
                {!editSlugValidation.valid ? (
                  <div className="flex flex-col gap-1" role="alert">
                    <Text size="xsmall" className="text-ui-fg-error">
                      {editSlugValidation.reason}
                    </Text>
                    {editSlugValidation.hasUppercase &&
                      editSlugValidation.suggested && (
                        <button
                          type="button"
                          onClick={() =>
                            setEditStoreForm((prev) => ({
                              ...prev,
                              slug: editSlugValidation.suggested,
                            }))
                          }
                          className="self-start text-xs font-medium text-ui-fg-interactive hover:underline"
                        >
                          Usar em minusculas ({editSlugValidation.suggested})
                        </button>
                      )}
                  </div>
                ) : editSlugConflict ? (
                  <Text size="xsmall" className="text-ui-fg-error" role="alert">
                    O slug &apos;{editStoreForm.slug}&apos; ja esta em uso por
                    outra loja.
                  </Text>
                ) : (
                  <Text size="xsmall" className="text-ui-fg-subtle">
                    O slug da URL aceita apenas letras minusculas, numeros e
                    hifens.
                  </Text>
                )}
              </div>
              <div className="flex flex-col gap-y-2">
                <Label>Dominio Principal</Label>
                <Input
                  value={editStoreForm.primary_domain}
                  onChange={(e) =>
                    setEditStoreForm({
                      ...editStoreForm,
                      primary_domain: e.target.value,
                    })
                  }
                />
              </div>
              <div className="flex flex-col gap-y-2">
                <Label>Pais Padrao (ISO 2 letras)</Label>
                <Input
                  value={editStoreForm.default_country_code}
                  maxLength={2}
                  onChange={(e) =>
                    setEditStoreForm({
                      ...editStoreForm,
                      default_country_code: e.target.value
                        .toLowerCase()
                        .slice(0, 2),
                    })
                  }
                />
              </div>
            </div>
          </FocusModal.Body>
        </FocusModal.Content>
      </FocusModal>

      <Drawer open={drawerOpen} onOpenChange={setDrawerOpen}>
        <Drawer.Content>
          <Drawer.Header>
            <Drawer.Title>Editar Rascunho com Regras MyShop</Drawer.Title>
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
                        Auditoria MyShop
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
