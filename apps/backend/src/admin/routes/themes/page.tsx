import { defineRouteConfig } from "@medusajs/admin-sdk"
import {
  ArrowUpRightOnBox,
  CheckCircleSolid,
  ComputerDesktop,
  Phone,
  Swatch,
} from "@medusajs/icons"
import {
  Button,
  Container,
  Drawer,
  Heading,
  Select,
  StatusBadge,
  Tabs,
  Text,
  toast,
  usePrompt,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useMemo, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { ThemeCatalogPanel } from "../../components/theme-catalog-panel"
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
  STOREFRONT_BASE_URL,
  type AdminMystoreStore,
  type ThemeSettingsShape,
  type ValidationReport,
} from "../../lib/design-tokens"
import {
  normalizeThemeSections,
  type AdminThemeSection,
} from "../../lib/theme-editor-helpers"

const FOCUS_TABS: Array<{ id: CustomizerFocusSection; label: string }> = [
  { id: "all", label: "Tudo" },
  { id: "announcement", label: "Anúncio" },
  { id: "header", label: "Cabeçalho" },
  { id: "hero", label: "Hero" },
  { id: "catalog", label: "Coleções" },
  { id: "editorial", label: "Editorial" },
  { id: "footer", label: "Rodapé" },
]

type WorkspaceTab = "editor" | "catalog"

const ThemesStudioPage = () => {
  const queryClient = useQueryClient()
  const prompt = usePrompt()
  const [searchParams, setSearchParams] = useSearchParams()

  const initialTab: WorkspaceTab =
    searchParams.get("tab") === "catalog" ? "catalog" : "editor"
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>(initialTab)
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(
    searchParams.get("store")
  )
  const [sidebarMode, setSidebarMode] = useState<SidebarMode>("sections")
  const [focusSection, setFocusSection] =
    useState<CustomizerFocusSection>("all")
  const [viewport, setViewport] = useState<CustomizerViewport>("desktop")
  const [historyOpen, setHistoryOpen] = useState(false)

  const [draftSettings, setDraftSettings] =
    useState<ThemeSettingsShape | null>(null)
  const [draftSections, setDraftSections] = useState<AdminThemeSection[]>([])
  const [undoSnapshot, setUndoSnapshot] = useState<{
    settings: ThemeSettingsShape
    sections: AdminThemeSection[]
  } | null>(null)
  const [auditReport, setAuditReport] = useState<ValidationReport | null>(null)
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)

  useEffect(() => {
    const paramTab = searchParams.get("tab")
    if (paramTab === "catalog" || paramTab === "editor") {
      setWorkspaceTab(paramTab)
    }
    const paramStore = searchParams.get("store")
    if (paramStore) {
      setSelectedStoreId(paramStore)
    }
  }, [searchParams])

  const { data: storesData, isLoading: storesLoading } = useQuery({
    queryKey: ["mystore-stores"],
    queryFn: () =>
      sdk.client.fetch<{ stores: AdminMystoreStore[] }>(
        "/admin/mystore/stores"
      ),
  })

  const stores = storesData?.stores ?? []

  const activeStore = useMemo(
    () => stores.find((s) => s.id === selectedStoreId) ?? stores[0] ?? null,
    [stores, selectedStoreId]
  )

  useEffect(() => {
    if (!activeStore?.installation) {
      setDraftSettings(null)
      setDraftSections([])
      setUndoSnapshot(null)
      setAuditReport(null)
      setHasUnsavedChanges(false)
      return
    }
    const clonedSettings = structuredClone(
      activeStore.installation.draft_settings_json
    )
    const normalizedSections = normalizeThemeSections(
      activeStore.installation.draft_sections_json
    )
    setDraftSettings(clonedSettings)
    setDraftSections(normalizedSections)
    setUndoSnapshot({
      settings: structuredClone(clonedSettings),
      sections: structuredClone(normalizedSections),
    })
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

  const updateDraftSections = (next: AdminThemeSection[]) => {
    setDraftSections(next)
    setHasUnsavedChanges(true)
  }

  const validateDraftMutation = useMutation({
    mutationFn: (payload: {
      settings: ThemeSettingsShape
      sections: AdminThemeSection[]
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
      sections: AdminThemeSection[]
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
        setUndoSnapshot({
          settings: structuredClone(draftSettings),
          sections: structuredClone(draftSections),
        })
      }
      toast.success("Rascunho guardado na base de dados.")
      queryClient.invalidateQueries({ queryKey: ["mystore-stores"] })
    },
    onError: (err: Error) => {
      toast.error(err.message || "Erro ao guardar rascunho.")
    },
  })

  const applyAndPublishMutation = useMutation({
    mutationFn: async (payload: {
      storeId: string
      settings: ThemeSettingsShape
      sections: AdminThemeSection[]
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
        setUndoSnapshot({
          settings: structuredClone(draftSettings),
          sections: structuredClone(draftSections),
        })
      }
      toast.success(
        `Tema aplicado e publicado (Revisão #${res.publication.publication_number}).`
      )
      queryClient.invalidateQueries({ queryKey: ["mystore-stores"] })
      queryClient.invalidateQueries({ queryKey: ["mystore-admin-overview"] })
    },
    onError: (err: Error) => {
      toast.error(err.message || "Não foi possível publicar as alterações.")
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
      toast.error(err.message || "Falha ao restaurar revisão.")
    },
  })

  const handleSelectWorkspaceTab = (tab: WorkspaceTab) => {
    setWorkspaceTab(tab)
    const next = new URLSearchParams(searchParams)
    next.set("tab", tab)
    setSearchParams(next, { replace: true })
  }

  const handleSelectSectionFromCanvas = (
    sec: Exclude<CustomizerFocusSection, "all">
  ) => {
    setSidebarMode("sections")
    setFocusSection(sec)
  }

  const activeLiveUrl = activeStore
    ? `${STOREFRONT_BASE_URL}/${activeStore.slug}/${activeStore.default_country_code || "ao"}`
    : STOREFRONT_BASE_URL

  return (
    <div className="flex flex-col gap-y-3">
      <Container className="divide-y p-0">
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <div className="flex items-center gap-2.5">
                <Heading level="h1">Temas</Heading>
                {activeStore && (
                  <StatusBadge color={hasUnsavedChanges ? "orange" : "green"}>
                    {hasUnsavedChanges ? "Alterações no rascunho" : "Publicado"}
                  </StatusBadge>
                )}
              </div>
              <Text size="xsmall" className="text-ui-fg-subtle mt-0.5">
                {activeStore
                  ? `${activeStore.name} (/${activeStore.slug}) · ${
                      activeStore.installation?.theme_id || "—"
                    } · Rev #${activeStore.installation?.published_revision ?? 0}`
                  : "Personalize o aspeto e secções da sua montra pública."}
              </Text>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {stores.length > 0 && (
              <div className="w-48">
                <Select
                  size="small"
                  value={activeStore?.id ?? ""}
                  onValueChange={(value) => {
                    setSelectedStoreId(value)
                    const next = new URLSearchParams(searchParams)
                    next.set("store", value)
                    setSearchParams(next, { replace: true })
                  }}
                >
                  <Select.Trigger>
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

            {workspaceTab === "editor" && activeStore && draftSettings && (
              <>
                <div className="border-ui-border-base bg-ui-bg-subtle flex items-center rounded-md border p-0.5">
                  <button
                    type="button"
                    aria-label="Prévia Desktop"
                    onClick={() => setViewport("desktop")}
                    className={`flex h-7 w-8 items-center justify-center rounded transition-colors ${
                      viewport === "desktop"
                        ? "bg-ui-bg-base text-ui-fg-base shadow-elevation-card-rest"
                        : "text-ui-fg-muted hover:text-ui-fg-base"
                    }`}
                  >
                    <ComputerDesktop className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Prévia Telemóvel"
                    onClick={() => setViewport("mobile")}
                    className={`flex h-7 w-8 items-center justify-center rounded transition-colors ${
                      viewport === "mobile"
                        ? "bg-ui-bg-base text-ui-fg-base shadow-elevation-card-rest"
                        : "text-ui-fg-muted hover:text-ui-fg-base"
                    }`}
                  >
                    <Phone className="h-3.5 w-3.5" />
                  </button>
                </div>

                <Button
                  size="small"
                  variant="secondary"
                  onClick={() => setHistoryOpen(true)}
                >
                  Histórico
                </Button>

                {hasUnsavedChanges && undoSnapshot && (
                  <Button
                    size="small"
                    variant="secondary"
                    onClick={() => {
                      setDraftSettings(structuredClone(undoSnapshot.settings))
                      setDraftSections(structuredClone(undoSnapshot.sections))
                      setHasUnsavedChanges(false)
                    }}
                  >
                    Desfazer
                  </Button>
                )}

                <Button
                  size="small"
                  variant="secondary"
                  disabled={
                    saveDraftMutation.isPending ||
                    applyAndPublishMutation.isPending
                  }
                  isLoading={saveDraftMutation.isPending}
                  onClick={() =>
                    saveDraftMutation.mutate({
                      storeId: activeStore.id,
                      settings: draftSettings,
                      sections: draftSections,
                    })
                  }
                >
                  Guardar Rascunho
                </Button>

                <Button
                  size="small"
                  variant="primary"
                  data-testid="admin-theme-apply-top-left"
                  isLoading={applyAndPublishMutation.isPending}
                  onClick={() =>
                    applyAndPublishMutation.mutate({
                      storeId: activeStore.id,
                      settings: draftSettings,
                      sections: draftSections,
                    })
                  }
                >
                  <CheckCircleSolid />
                  Aplicar e Publicar
                </Button>
              </>
            )}

            <a href={activeLiveUrl} target="_blank" rel="noreferrer">
              <Button size="small" variant="secondary">
                Abrir Montra
                <ArrowUpRightOnBox />
              </Button>
            </a>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3">
          <Tabs
            value={workspaceTab}
            onValueChange={(value) =>
              handleSelectWorkspaceTab(value as WorkspaceTab)
            }
          >
            <Tabs.List>
              <Tabs.Trigger value="editor">Editor Visual</Tabs.Trigger>
              <Tabs.Trigger value="catalog">Catálogo de Temas</Tabs.Trigger>
            </Tabs.List>
          </Tabs>

          <Link
            to="/settings/stores"
            className="txt-compact-small-plus text-ui-fg-interactive hover:underline"
          >
            Gerir lojas e domínios em Configurações
          </Link>
        </div>
      </Container>

      {storesLoading ? (
        <Container className="p-8">
          <Text size="small" className="text-ui-fg-subtle">
            A carregar espaço de temas...
          </Text>
        </Container>
      ) : !activeStore ? (
        <Container className="flex flex-col items-start gap-3 p-8">
          <Heading level="h2">Nenhuma loja configurada</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Provisione ou sincronize a sua primeira loja nas Configurações para
            começar a personalizar temas.
          </Text>
          <Link to="/settings/stores">
            <Button size="small" variant="primary">
              Ir para Lojas Multi-Tenant
            </Button>
          </Link>
        </Container>
      ) : workspaceTab === "catalog" ? (
        <ThemeCatalogPanel
          activeStore={activeStore}
          onSwitchToEditor={() => handleSelectWorkspaceTab("editor")}
        />
      ) : !draftSettings ? (
        <Container className="flex flex-col items-start gap-3 p-8">
          <Heading level="h2">Nenhum tema instalado nesta loja</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Escolha um tema oficial no Catálogo para ativar o Editor Visual.
          </Text>
          <Button
            size="small"
            variant="primary"
            onClick={() => handleSelectWorkspaceTab("catalog")}
          >
            Explorar Catálogo de Temas
          </Button>
        </Container>
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <ThemeCustomizerSidebar
              mode={sidebarMode}
              onModeChange={setSidebarMode}
              focusSection={focusSection}
              onFocusSectionChange={setFocusSection}
              settings={draftSettings}
              sections={draftSections}
              onChange={updateDraftSettings}
              onSectionsChange={updateDraftSections}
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

          <div className="flex flex-col gap-3 lg:col-span-8">
            <Container className="divide-y p-0">
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <Text size="small" weight="plus">
                  Pré-visualização Interativa
                </Text>

                <div className="flex flex-wrap items-center gap-1">
                  {FOCUS_TABS.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setFocusSection(tab.id)}
                      className={`txt-compact-xsmall-plus rounded-md px-2.5 py-1 transition-colors ${
                        focusSection === tab.id
                          ? "bg-ui-bg-component text-ui-fg-base shadow-elevation-card-rest"
                          : "text-ui-fg-subtle hover:text-ui-fg-base"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-ui-bg-subtle p-4 sm:p-5">
                <ThemePreviewCanvas
                  settings={draftSettings}
                  sections={draftSections}
                  focusSection={focusSection}
                  viewport={viewport}
                  onSelectSection={handleSelectSectionFromCanvas}
                />
              </div>
            </Container>
          </div>
        </div>
      )}

      <Drawer open={historyOpen} onOpenChange={setHistoryOpen}>
        <Drawer.Content>
          <Drawer.Header>
            <Drawer.Title>Histórico de Publicações</Drawer.Title>
          </Drawer.Header>
          <Drawer.Body className="divide-y divide-ui-border-base overflow-y-auto p-0">
            {activeStore?.publications?.length ? (
              activeStore.publications.map((pub) => (
                <div
                  key={pub.id}
                  className="flex items-center justify-between gap-3 px-6 py-4"
                >
                  <div>
                    <Text size="small" weight="plus" className="tabular-nums">
                      Revisão #{pub.publication_number} · {pub.theme_id}
                    </Text>
                    <Text size="xsmall" className="text-ui-fg-subtle">
                      Por {pub.published_by} ·{" "}
                      {new Date(pub.published_at).toLocaleString("pt-AO")}
                    </Text>
                  </div>
                  <Button
                    size="small"
                    variant="secondary"
                    isLoading={rollbackMutation.isPending}
                    onClick={async () => {
                      const confirmed = await prompt({
                        title: `Restaurar Revisão #${pub.publication_number}?`,
                        description:
                          "O rascunho atual e a montra pública serão atualizados para esta versão.",
                        confirmText: "Restaurar",
                        cancelText: "Cancelar",
                      })
                      if (!confirmed) return
                      rollbackMutation.mutate({
                        storeId: activeStore.id,
                        publicationId: pub.id,
                      })
                    }}
                  >
                    Restaurar
                  </Button>
                </div>
              ))
            ) : (
              <div className="p-6">
                <Text size="small" className="text-ui-fg-subtle">
                  Nenhuma revisão publicada ainda para esta loja.
                </Text>
              </div>
            )}
          </Drawer.Body>
        </Drawer.Content>
      </Drawer>
    </div>
  )
}

export const config = defineRouteConfig({
  label: "Temas",
  icon: Swatch,
  rank: 2,
})

export default ThemesStudioPage
