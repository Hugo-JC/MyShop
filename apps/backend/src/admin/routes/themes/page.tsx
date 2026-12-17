import { defineRouteConfig } from "@medusajs/admin-sdk"
import {
  ArrowPath,
  ArrowUpRightOnBox,
  CheckCircleSolid,
  ComputerDesktop,
  Phone,
  Plus,
  Swatch,
} from "@medusajs/icons"
import {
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
import { useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import {
  ThemeCustomizerSidebar,
  type SidebarMode,
} from "../../components/theme-customizer-sidebar"
import {
  ThemePreviewCanvas,
  type CustomizerFocusSection,
  type CustomizerViewport,
} from "../../components/theme-preview-canvas"
import { sdk } from "../../lib/client"
import {
  normalizeAdminNameKey,
  slugifyAdminInput,
  STOREFRONT_BASE_URL,
  unwrapSectionsList,
  validateAdminSlug,
  type AdminMystoreStore,
  type ThemeSettingsShape,
  type ValidationReport,
} from "../../lib/design-tokens"

const FOCUS_TABS: Array<{ id: CustomizerFocusSection; label: string }> = [
  { id: "all", label: "Todos" },
  { id: "announcement", label: "Anúncio" },
  { id: "header", label: "Cabeçalho" },
  { id: "hero", label: "Hero & Badges" },
  { id: "catalog", label: "Catálogo" },
  { id: "editorial", label: "Editorial" },
]

const ThemesStudioPage = () => {
  const queryClient = useQueryClient()
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null)
  const [sidebarMode, setSidebarMode] = useState<SidebarMode>("sections")
  const [focusSection, setFocusSection] =
    useState<CustomizerFocusSection>("all")
  const [viewport, setViewport] = useState<CustomizerViewport>("desktop")

  const [createOpen, setCreateOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [slugTouched, setSlugTouched] = useState(false)
  const [storeSearchQuery, setStoreSearchQuery] = useState("")

  const [newStore, setNewStore] = useState({
    name: "",
    slug: "",
    primary_domain: "",
    default_country_code: "ao",
  })
  const [editStoreForm, setEditStoreForm] = useState({
    name: "",
    slug: "",
    primary_domain: "",
    default_country_code: "ao",
  })

  const [draftSettings, setDraftSettings] =
    useState<ThemeSettingsShape | null>(null)
  const [undoSnapshot, setUndoSnapshot] = useState<ThemeSettingsShape | null>(
    null
  )
  const [draftSections, setDraftSections] = useState<
    Record<string, unknown>[]
  >([])
  const [auditReport, setAuditReport] = useState<ValidationReport | null>(null)
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)

  const { data: storesData, isLoading: storesLoading } = useQuery({
    queryKey: ["mystore-stores"],
    queryFn: () =>
      sdk.client.fetch<{ stores: AdminMystoreStore[] }>(
        "/admin/mystore/stores"
      ),
  })

  const stores = storesData?.stores ?? []

  const filteredStores = useMemo(() => {
    const q = storeSearchQuery.trim().toLowerCase()
    if (!q) return stores
    return stores.filter(
      (store) =>
        store.name.toLowerCase().includes(q) ||
        store.slug.toLowerCase().includes(q) ||
        store.primary_domain.toLowerCase().includes(q)
    )
  }, [stores, storeSearchQuery])

  const activeStore = useMemo(
    () =>
      stores.find((s) => s.id === selectedStoreId) ??
      filteredStores[0] ??
      stores[0] ??
      null,
    [stores, filteredStores, selectedStoreId]
  )

  useEffect(() => {
    if (!activeStore?.installation) {
      setDraftSettings(null)
      setUndoSnapshot(null)
      setDraftSections([])
      setAuditReport(null)
      setHasUnsavedChanges(false)
      return
    }
    const cloned = structuredClone(activeStore.installation.draft_settings_json)
    setDraftSettings(cloned)
    setUndoSnapshot(structuredClone(cloned))
    setDraftSections(
      structuredClone(
        unwrapSectionsList(activeStore.installation.draft_sections_json)
      )
    )
    setAuditReport(activeStore.installation.validation_report)
    setHasUnsavedChanges(false)
  }, [
    activeStore?.id,
    activeStore?.installation?.theme_id,
    activeStore?.installation?.published_revision,
  ])

  const updateDraftSettings = (next: ThemeSettingsShape) => {
    setDraftSettings(next)
    setHasUnsavedChanges(true)
  }

  const cleanedNewStoreName = newStore.name.trim().replace(/\s+/g, " ")
  const newStoreNameConflict = useMemo(() => {
    if (!cleanedNewStoreName) return null
    const key = normalizeAdminNameKey(cleanedNewStoreName)
    return stores.find((s) => normalizeAdminNameKey(s.name) === key) ?? null
  }, [cleanedNewStoreName, stores])

  const newSlugValidation = useMemo(
    () => validateAdminSlug(newStore.slug),
    [newStore.slug]
  )
  const newSlugConflict = useMemo(
    () =>
      Boolean(
        newSlugValidation.valid &&
          stores.some((s) => s.slug.toLowerCase() === newStore.slug.trim())
      ),
    [newSlugValidation.valid, newStore.slug, stores]
  )
  const canCreateStore = Boolean(
    cleanedNewStoreName.length >= 2 &&
      !newStoreNameConflict &&
      newSlugValidation.valid &&
      !newSlugConflict
  )

  const cleanedEditStoreName = editStoreForm.name.trim().replace(/\s+/g, " ")
  const editStoreNameConflict = useMemo(() => {
    if (!cleanedEditStoreName || !activeStore) return null
    const key = normalizeAdminNameKey(cleanedEditStoreName)
    return (
      stores.find(
        (s) => s.id !== activeStore.id && normalizeAdminNameKey(s.name) === key
      ) ?? null
    )
  }, [cleanedEditStoreName, stores, activeStore])

  const editSlugValidation = useMemo(
    () => validateAdminSlug(editStoreForm.slug),
    [editStoreForm.slug]
  )
  const editSlugConflict = useMemo(
    () =>
      Boolean(
        activeStore &&
          editSlugValidation.valid &&
          stores.some(
            (s) =>
              s.id !== activeStore.id &&
              s.slug.toLowerCase() === editStoreForm.slug.trim()
          )
      ),
    [activeStore, editSlugValidation.valid, editStoreForm.slug, stores]
  )
  const canSaveEditStore = Boolean(
    activeStore &&
      cleanedEditStoreName.length >= 2 &&
      !editStoreNameConflict &&
      editSlugValidation.valid &&
      !editSlugConflict
  )

  const createStoreMutation = useMutation({
    mutationFn: (payload: typeof newStore) =>
      sdk.client.fetch<{ store: AdminMystoreStore }>("/admin/mystore/stores", {
        method: "POST",
        body: payload,
      }),
    onSuccess: (res) => {
      toast.success(`Loja ${res.store.name} criada e provisionada.`)
      setCreateOpen(false)
      setSlugTouched(false)
      setNewStore({
        name: "",
        slug: "",
        primary_domain: "",
        default_country_code: "ao",
      })
      setSelectedStoreId(res.store.id)
      queryClient.invalidateQueries({ queryKey: ["mystore-stores"] })
      queryClient.invalidateQueries({ queryKey: ["mystore-admin-overview"] })
      queryClient.invalidateQueries({ queryKey: ["mystore-marketplace"] })
    },
    onError: (err: Error) => {
      toast.error(err.message || "Falha ao criar loja.")
    },
  })

  const updateStoreMutation = useMutation({
    mutationFn: (payload: {
      storeId: string
      name: string
      slug: string
      primary_domain: string
      default_country_code: string
    }) =>
      sdk.client.fetch<{ store: AdminMystoreStore }>(
        `/admin/mystore/stores/${payload.storeId}`,
        {
          method: "PATCH",
          body: {
            name: payload.name,
            slug: payload.slug,
            primary_domain: payload.primary_domain,
            default_country_code: payload.default_country_code,
          },
        }
      ),
    onSuccess: (res) => {
      toast.success(`Loja ${res.store.name} atualizada.`)
      setEditOpen(false)
      queryClient.invalidateQueries({ queryKey: ["mystore-stores"] })
      queryClient.invalidateQueries({ queryKey: ["mystore-admin-overview"] })
    },
    onError: (err: Error) => {
      toast.error(err.message || "Falha ao atualizar loja.")
    },
  })

  const toggleStatusMutation = useMutation({
    mutationFn: (payload: {
      storeId: string
      status: "active" | "suspended"
    }) =>
      sdk.client.fetch(`/admin/mystore/stores/${payload.storeId}/status`, {
        method: "POST",
        body: { status: payload.status },
      }),
    onSuccess: () => {
      toast.success("Estado da loja atualizado.")
      queryClient.invalidateQueries({ queryKey: ["mystore-stores"] })
    },
    onError: (err: Error) => {
      toast.error(err.message || "Falha ao alterar estado.")
    },
  })

  const syncStoresMutation = useMutation({
    mutationFn: () =>
      sdk.client.fetch<{ synced_count: number }>("/admin/mystore/stores/sync", {
        method: "POST",
      }),
    onSuccess: (res) => {
      toast.success(`Lojas sincronizadas (${res.synced_count}).`)
      queryClient.invalidateQueries({ queryKey: ["mystore-stores"] })
    },
    onError: (err: Error) => {
      toast.error(err.message || "Falha ao sincronizar lojas.")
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
    onSuccess: (res) => {
      setAuditReport(res.report)
      if (res.valid) {
        toast.success(`Validação WCAG AA aprovada (${res.report.score}%).`)
      } else {
        toast.warning("Existem regras bloqueantes na auditoria.")
      }
    },
    onError: (err: Error) => {
      toast.error(err.message || "Falha na validação do tema.")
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
    onSuccess: (res) => {
      setAuditReport(res.report)
      setHasUnsavedChanges(false)
      if (draftSettings) {
        setUndoSnapshot(structuredClone(draftSettings))
      }
      toast.success("Rascunho guardado na base de dados.")
      queryClient.invalidateQueries({ queryKey: ["mystore-stores"] })
    },
    onError: (err: Error) => {
      toast.error(err.message || "Erro ao guardar rascunho.")
    },
  })

  // Primary "Aplicar" mutation (Top-left CTA): persists draft + publishes immediately + revalidates storefront
  const applyAndPublishMutation = useMutation({
    mutationFn: async (payload: {
      storeId: string
      settings: ThemeSettingsShape
      sections: Record<string, unknown>[]
    }) => {
      await sdk.client.fetch(
        `/admin/mystore/stores/${payload.storeId}/theme/draft`,
        {
          method: "POST",
          body: {
            settings: payload.settings,
            sections: payload.sections,
          },
        }
      )
      return sdk.client.fetch<{
        publication: { publication_number: number }
        report: ValidationReport
      }>(`/admin/mystore/stores/${payload.storeId}/theme/publish`, {
        method: "POST",
      })
    },
    onSuccess: (res) => {
      setAuditReport(res.report)
      setHasUnsavedChanges(false)
      if (draftSettings) {
        setUndoSnapshot(structuredClone(draftSettings))
      }
      toast.success(
        `Tema aplicado e publicado (Revisão #${res.publication.publication_number}). Todas as montras sincronizadas.`
      )
      queryClient.invalidateQueries({ queryKey: ["mystore-stores"] })
      queryClient.invalidateQueries({ queryKey: ["mystore-admin-overview"] })
    },
    onError: (err: Error) => {
      toast.error(err.message || "Não foi possível aplicar as alterações.")
    },
  })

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
      toast.success("Revisão anterior restaurada e publicada.")
      setHistoryOpen(false)
      queryClient.invalidateQueries({ queryKey: ["mystore-stores"] })
    },
    onError: (err: Error) => {
      toast.error(err.message || "Falha ao restaurar versão.")
    },
  })

  const activeLiveUrl = activeStore
    ? `${STOREFRONT_BASE_URL}/${activeStore.slug}/${activeStore.default_country_code || "ao"}`
    : STOREFRONT_BASE_URL

  return (
    <div className="flex flex-col gap-4 rounded-3xl bg-[#FAF9F7] p-5">
      {/* Top Shopify Customizer Bar with "Aplicar" button in top-left */}
      <Container className="rounded-3xl border-0 bg-white px-5 py-4 shadow-[0_4px_30px_-10px_rgba(24,24,27,0.06)]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          {/* Top-Left: Primary "Aplicar" CTA + Undo + Save Draft */}
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              size="small"
              data-testid="admin-theme-apply-top-left"
              className="rounded-xl bg-[#1F2937] px-4 text-white hover:bg-[#111827]"
              disabled={!activeStore || !draftSettings}
              isLoading={applyAndPublishMutation.isPending}
              onClick={() => {
                if (!activeStore || !draftSettings) return
                applyAndPublishMutation.mutate({
                  storeId: activeStore.id,
                  settings: draftSettings,
                  sections: draftSections,
                })
              }}
            >
              <CheckCircleSolid className="h-3.5 w-3.5" />
              Aplicar
            </Button>

            <Button
              size="small"
              variant="secondary"
              className="rounded-xl"
              disabled={
                !activeStore ||
                !draftSettings ||
                saveDraftMutation.isPending ||
                applyAndPublishMutation.isPending
              }
              isLoading={saveDraftMutation.isPending}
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

            {hasUnsavedChanges && undoSnapshot && (
              <Button
                size="small"
                variant="secondary"
                className="rounded-xl"
                onClick={() => {
                  setDraftSettings(structuredClone(undoSnapshot))
                  setHasUnsavedChanges(false)
                }}
              >
                Desfazer
              </Button>
            )}

            <div className="ml-1 hidden h-5 w-[1px] bg-[#E4E4E7] md:block" />

            <div className="hidden flex-col md:flex">
              <div className="flex items-center gap-2">
                <Text size="small" weight="plus" className="text-[#1A1C20]">
                  {activeStore?.name ?? "Editor MyShop"}
                </Text>
                <span className="text-[11px] font-medium text-[#5A606D] tabular-nums">
                  {activeStore?.installation?.theme_id || "—"} · Rev #
                  {activeStore?.installation?.published_revision ?? 0}
                </span>
              </div>
              <Text size="xsmall" className="text-[11px] text-[#6B7280]">
                {hasUnsavedChanges
                  ? "Alterações pendentes no rascunho"
                  : "Sincronizado com a montra pública"}
              </Text>
            </div>
          </div>

          {/* Center/Right: Store Selector, Viewport Switcher & Management */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Viewport Toggle */}
            <div className="flex items-center rounded-xl bg-[#F6F6F4] p-1">
              <button
                type="button"
                title="Prévia Desktop"
                onClick={() => setViewport("desktop")}
                className={`flex h-7 w-8 items-center justify-center rounded-lg transition-colors ${
                  viewport === "desktop"
                    ? "bg-white text-[#1A1C20] shadow-xs"
                    : "text-[#6B7280] hover:text-[#1A1C20]"
                }`}
              >
                <ComputerDesktop className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title="Prévia Telemóvel"
                onClick={() => setViewport("mobile")}
                className={`flex h-7 w-8 items-center justify-center rounded-lg transition-colors ${
                  viewport === "mobile"
                    ? "bg-white text-[#1A1C20] shadow-xs"
                    : "text-[#6B7280] hover:text-[#1A1C20]"
                }`}
              >
                <Phone className="h-3.5 w-3.5" />
              </button>
            </div>

            {stores.length > 0 && (
              <div className="w-44">
                <Select
                  value={activeStore?.id ?? ""}
                  onValueChange={(value) => setSelectedStoreId(value)}
                >
                  <Select.Trigger className="rounded-xl bg-[#F6F6F4]">
                    <Select.Value placeholder="Selecionar loja" />
                  </Select.Trigger>
                  <Select.Content>
                    {stores.map((store) => (
                      <Select.Item key={store.id} value={store.id}>
                        {store.name}
                      </Select.Item>
                    ))}
                  </Select.Content>
                </Select>
              </div>
            )}

            <Button
              size="small"
              variant="secondary"
              className="rounded-xl"
              onClick={() => setHistoryOpen(true)}
            >
              Histórico
            </Button>

            <Button
              size="small"
              variant="secondary"
              className="rounded-xl"
              onClick={() => setCreateOpen(true)}
            >
              <Plus className="h-3.5 w-3.5" />
              Nova Loja
            </Button>

            <a
              href={activeLiveUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-xl bg-[#F6F6F4] px-3 py-1.5 text-xs font-medium text-[#1A1C20] hover:bg-[#EAEAE6]"
            >
              <span>Abrir Loja</span>
              <ArrowUpRightOnBox className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        {/* Store Operations Bar */}
        {activeStore && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#F1F1EE] pt-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="w-56">
                <Input
                  size="small"
                  placeholder="Filtrar loja (ex: capshop)"
                  value={storeSearchQuery}
                  onChange={(e) => setStoreSearchQuery(e.target.value)}
                />
              </div>
              <span className="text-xs text-[#5A606D]">
                Rota pública:{" "}
                <code className="rounded bg-[#F6F6F4] px-1.5 py-0.5 text-[11px] text-[#1A1C20]">
                  /{activeStore.slug}
                </code>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link to="/marketplace">
                <Button size="small" variant="secondary" className="rounded-xl">
                  Trocar no Marketplace
                </Button>
              </Link>
              <Button
                size="small"
                variant="secondary"
                className="rounded-xl"
                onClick={() => {
                  setEditStoreForm({
                    name: activeStore.name,
                    slug: activeStore.slug,
                    primary_domain: activeStore.primary_domain,
                    default_country_code:
                      activeStore.default_country_code || "ao",
                  })
                  setEditOpen(true)
                }}
              >
                Editar Loja
              </Button>
              <Button
                size="small"
                variant="secondary"
                className="rounded-xl"
                isLoading={toggleStatusMutation.isPending}
                onClick={() =>
                  toggleStatusMutation.mutate({
                    storeId: activeStore.id,
                    status:
                      activeStore.status === "active" ? "suspended" : "active",
                  })
                }
              >
                {activeStore.status === "active" ? "Suspender" : "Reativar"}
              </Button>
              <Button
                size="small"
                variant="secondary"
                className="rounded-xl"
                isLoading={syncStoresMutation.isPending}
                onClick={() => syncStoresMutation.mutate()}
              >
                <ArrowPath className="h-3.5 w-3.5" />
                Sincronizar
              </Button>
            </div>
          </div>
        )}
      </Container>

      {/* Main Split Customizer: Shopify Sidebar + Isolated Theme Element Previews */}
      {storesLoading ? (
        <Container className="rounded-3xl border-0 bg-white p-8">
          <Text size="small" className="text-[#5A606D]">
            A carregar editor de temas MyShop...
          </Text>
        </Container>
      ) : !activeStore || !draftSettings ? (
        <Container className="rounded-3xl border-0 bg-white p-8">
          <Heading level="h2" className="text-base font-semibold text-[#1A1C20]">
            Nenhuma loja ativa selecionada
          </Heading>
          <Text size="small" className="mt-1 text-[#5A606D]">
            Crie a primeira loja ou sincronize os canais existentes para abrir o
            personalizador visual.
          </Text>
          <div className="mt-4 flex gap-2">
            <Button
              size="small"
              className="rounded-xl bg-[#1F2937] text-white"
              onClick={() => setCreateOpen(true)}
            >
              Criar Primeira Loja
            </Button>
            <Button
              size="small"
              variant="secondary"
              className="rounded-xl"
              onClick={() => syncStoresMutation.mutate()}
            >
              Sincronizar Lojas
            </Button>
          </div>
        </Container>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left: Shopify OS 2.0-style Sidebar Switcher */}
          <div className="lg:col-span-4 xl:col-span-4">
            <ThemeCustomizerSidebar
              mode={sidebarMode}
              onModeChange={setSidebarMode}
              focusSection={focusSection}
              onFocusSectionChange={setFocusSection}
              settings={draftSettings}
              onChange={updateDraftSettings}
              storeSlug={activeStore.slug}
              auditReport={auditReport}
              revalidating={validateDraftMutation.isPending}
              onRevalidate={() =>
                validateDraftMutation.mutate({
                  settings: draftSettings,
                  sections: draftSections,
                })
              }
            />
          </div>

          {/* Right: Isolated Focused Theme Previews (No Full Site Embed) */}
          <div className="flex flex-col gap-4 lg:col-span-8 xl:col-span-8">
            <Container className="rounded-3xl border-0 bg-white p-4 shadow-[0_4px_30px_-10px_rgba(24,24,27,0.06)]">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <Text size="small" weight="plus" className="text-[#1A1C20]">
                    Prévias Focadas por Elemento
                  </Text>
                  <Text size="xsmall" className="text-[#5A606D]">
                    Clique em qualquer bloco abaixo para editar textos, badges,
                    cabeçalho e tokens sem carregar a loja inteira.
                  </Text>
                </div>
                <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[#F6F6F4] p-1">
                  {FOCUS_TABS.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setFocusSection(tab.id)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                        focusSection === tab.id
                          ? "bg-white text-[#1A1C20] shadow-xs"
                          : "text-[#5A606D] hover:text-[#1A1C20]"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>
            </Container>

            <div className="rounded-3xl bg-[#F2F1EE] p-5">
              <ThemePreviewCanvas
                settings={draftSettings}
                focusSection={focusSection}
                viewport={viewport}
                onSelectSection={(sec) => {
                  setSidebarMode("sections")
                  setFocusSection(sec)
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Modal: Nova Loja */}
      <FocusModal open={createOpen} onOpenChange={setCreateOpen}>
        <FocusModal.Content>
          <FocusModal.Header>
            <Heading level="h2">Criar Nova Loja Multi-Tenant</Heading>
          </FocusModal.Header>
          <FocusModal.Body className="flex flex-col gap-4 p-6">
            <div className="flex flex-col gap-1.5">
              <Label>Nome da Loja (aceita maiúsculas, ex: CapShop)</Label>
              <Input
                value={newStore.name}
                placeholder="Ex: CapShop"
                onChange={(e) => {
                  const nextName = e.target.value
                  const autoSlug = slugifyAdminInput(nextName)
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
              />
              {newStoreNameConflict && (
                <Text size="xsmall" className="text-red-600">
                  O nome &quot;{cleanedNewStoreName}&quot; já está em uso por{" "}
                  &quot;{newStoreNameConflict.name}&quot;.
                </Text>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>Slug da URL (apenas minúsculas, ex: capshop)</Label>
              <Input
                value={newStore.slug}
                placeholder="capshop"
                onChange={(e) => {
                  setSlugTouched(true)
                  setNewStore((p) => ({
                    ...p,
                    slug: e.target.value.replace(/[^a-zA-Z0-9-]/g, ""),
                  }))
                }}
              />
              {!newSlugValidation.valid && (
                <Text size="xsmall" className="text-red-600">
                  {newSlugValidation.reason}
                </Text>
              )}
              {newSlugConflict && (
                <Text size="xsmall" className="text-red-600">
                  O slug &apos;{newStore.slug}&apos; já está em uso.
                </Text>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>Domínio Principal</Label>
              <Input
                value={newStore.primary_domain}
                placeholder="capshop.myshop.local"
                onChange={(e) =>
                  setNewStore((p) => ({ ...p, primary_domain: e.target.value }))
                }
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>País Padrão (ISO 2)</Label>
              <Input
                value={newStore.default_country_code}
                maxLength={2}
                onChange={(e) =>
                  setNewStore((p) => ({
                    ...p,
                    default_country_code: e.target.value.toLowerCase(),
                  }))
                }
              />
            </div>
          </FocusModal.Body>
          <FocusModal.Footer>
            <Button
              variant="secondary"
              onClick={() => setCreateOpen(false)}
              className="rounded-xl"
            >
              Cancelar
            </Button>
            <Button
              className="rounded-xl bg-[#1F2937] text-white"
              disabled={!canCreateStore}
              isLoading={createStoreMutation.isPending}
              onClick={() =>
                createStoreMutation.mutate({
                  ...newStore,
                  name: cleanedNewStoreName,
                  slug: newStore.slug.trim(),
                })
              }
            >
              Provisionar Loja
            </Button>
          </FocusModal.Footer>
        </FocusModal.Content>
      </FocusModal>

      {/* Modal: Editar Loja */}
      <FocusModal open={editOpen} onOpenChange={setEditOpen}>
        <FocusModal.Content>
          <FocusModal.Header>
            <Heading level="h2">Editar Dados da Loja</Heading>
          </FocusModal.Header>
          <FocusModal.Body className="flex flex-col gap-4 p-6">
            <div className="flex flex-col gap-1.5">
              <Label>Nome da Loja</Label>
              <Input
                value={editStoreForm.name}
                onChange={(e) =>
                  setEditStoreForm((p) => ({ ...p, name: e.target.value }))
                }
              />
              {editStoreNameConflict && (
                <Text size="xsmall" className="text-red-600">
                  Este nome já pertence à loja &quot;{editStoreNameConflict.name}
                  &quot;.
                </Text>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>Slug (apenas minúsculas)</Label>
              <Input
                value={editStoreForm.slug}
                onChange={(e) =>
                  setEditStoreForm((p) => ({
                    ...p,
                    slug: e.target.value.replace(/[^a-zA-Z0-9-]/g, ""),
                  }))
                }
              />
              {!editSlugValidation.valid && (
                <Text size="xsmall" className="text-red-600">
                  {editSlugValidation.reason}
                </Text>
              )}
              {editSlugConflict && (
                <Text size="xsmall" className="text-red-600">
                  Slug já em uso por outra loja.
                </Text>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>Domínio</Label>
              <Input
                value={editStoreForm.primary_domain}
                onChange={(e) =>
                  setEditStoreForm((p) => ({
                    ...p,
                    primary_domain: e.target.value,
                  }))
                }
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>País Padrão (ISO 2)</Label>
              <Input
                value={editStoreForm.default_country_code}
                maxLength={2}
                onChange={(e) =>
                  setEditStoreForm((p) => ({
                    ...p,
                    default_country_code: e.target.value.toLowerCase(),
                  }))
                }
              />
            </div>
          </FocusModal.Body>
          <FocusModal.Footer>
            <Button
              variant="secondary"
              onClick={() => setEditOpen(false)}
              className="rounded-xl"
            >
              Cancelar
            </Button>
            <Button
              className="rounded-xl bg-[#1F2937] text-white"
              disabled={!canSaveEditStore}
              isLoading={updateStoreMutation.isPending}
              onClick={() => {
                if (!activeStore) return
                updateStoreMutation.mutate({
                  storeId: activeStore.id,
                  name: cleanedEditStoreName,
                  slug: editStoreForm.slug.trim(),
                  primary_domain: editStoreForm.primary_domain.trim(),
                  default_country_code:
                    editStoreForm.default_country_code.trim() || "ao",
                })
              }}
            >
              Guardar Alterações
            </Button>
          </FocusModal.Footer>
        </FocusModal.Content>
      </FocusModal>

      {/* Drawer: Histórico de Publicações e Rollback */}
      <Drawer open={historyOpen} onOpenChange={setHistoryOpen}>
        <Drawer.Content>
          <Drawer.Header>
            <Drawer.Title>Histórico de Publicações</Drawer.Title>
          </Drawer.Header>
          <Drawer.Body className="flex flex-col gap-3 overflow-y-auto p-5">
            {activeStore?.publications?.length ? (
              activeStore.publications.map((pub) => (
                <div
                  key={pub.id}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-[#F6F6F4] p-4"
                >
                  <div>
                    <Text size="small" weight="plus" className="text-[#1A1C20]">
                      Revisão #{pub.publication_number} · {pub.theme_id}
                    </Text>
                    <Text size="xsmall" className="text-[#5A606D]">
                      Por {pub.published_by} ·{" "}
                      {new Date(pub.published_at).toLocaleString("pt-AO")}
                    </Text>
                  </div>
                  <Button
                    size="small"
                    variant="secondary"
                    className="rounded-xl"
                    isLoading={rollbackMutation.isPending}
                    onClick={() =>
                      rollbackMutation.mutate({
                        storeId: activeStore.id,
                        publicationId: pub.id,
                      })
                    }
                  >
                    Restaurar
                  </Button>
                </div>
              ))
            ) : (
              <Text size="small" className="text-[#5A606D]">
                Nenhuma revisão publicada ainda para esta loja.
              </Text>
            )}
          </Drawer.Body>
        </Drawer.Content>
      </Drawer>
    </div>
  )
}

export const config = defineRouteConfig({
  label: "Temas & Editor",
  icon: Swatch,
  rank: 3,
})

export default ThemesStudioPage
