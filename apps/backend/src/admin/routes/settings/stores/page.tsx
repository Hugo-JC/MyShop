import { defineRouteConfig } from "@medusajs/admin-sdk"
import {
  ArrowPath,
  ArrowUpRightOnBox,
  PencilSquare,
  Plus,
  Swatch,
} from "@medusajs/icons"
import {
  Badge,
  Button,
  Container,
  FocusModal,
  Heading,
  Input,
  Label,
  StatusBadge,
  Table,
  Tabs,
  Text,
  toast,
  usePrompt,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { sdk } from "../../../lib/client"
import {
  normalizeAdminNameKey,
  slugifyAdminInput,
  STOREFRONT_BASE_URL,
  validateAdminSlug,
  type AdminMystoreStore,
} from "../../../lib/design-tokens"

type StatusFilter = "all" | "active" | "suspended"

const SettingsStoresPage = () => {
  const queryClient = useQueryClient()
  const prompt = usePrompt()

  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all")
  const [createOpen, setCreateOpen] = useState(false)
  const [editingStore, setEditingStore] = useState<AdminMystoreStore | null>(
    null
  )
  const [slugTouched, setSlugTouched] = useState(false)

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

  const { data: storesData, isLoading } = useQuery({
    queryKey: ["mystore-stores"],
    queryFn: () =>
      sdk.client.fetch<{ stores: AdminMystoreStore[] }>(
        "/admin/mystore/stores"
      ),
  })

  const stores = storesData?.stores ?? []

  const filteredStores = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return stores.filter((store) => {
      if (statusFilter !== "all" && store.status !== statusFilter) {
        return false
      }
      if (!q) return true
      return (
        store.name.toLowerCase().includes(q) ||
        store.slug.toLowerCase().includes(q) ||
        store.primary_domain.toLowerCase().includes(q)
      )
    })
  }, [stores, searchQuery, statusFilter])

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
    if (!cleanedEditStoreName || !editingStore) return null
    const key = normalizeAdminNameKey(cleanedEditStoreName)
    return (
      stores.find(
        (s) =>
          s.id !== editingStore.id && normalizeAdminNameKey(s.name) === key
      ) ?? null
    )
  }, [cleanedEditStoreName, stores, editingStore])

  const editSlugValidation = useMemo(
    () => validateAdminSlug(editStoreForm.slug),
    [editStoreForm.slug]
  )
  const editSlugConflict = useMemo(
    () =>
      Boolean(
        editingStore &&
          editSlugValidation.valid &&
          stores.some(
            (s) =>
              s.id !== editingStore.id &&
              s.slug.toLowerCase() === editStoreForm.slug.trim()
          )
      ),
    [editingStore, editSlugValidation.valid, editStoreForm.slug, stores]
  )
  const canSaveEditStore = Boolean(
    editingStore &&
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
      setEditingStore(null)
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
      queryClient.invalidateQueries({ queryKey: ["mystore-admin-overview"] })
    },
    onError: (err: Error) => {
      toast.error(err.message || "Falha ao alterar estado da loja.")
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
      queryClient.invalidateQueries({ queryKey: ["mystore-admin-overview"] })
    },
    onError: (err: Error) => {
      toast.error(err.message || "Falha ao sincronizar lojas.")
    },
  })

  const handleToggleStoreStatus = async (store: AdminMystoreStore) => {
    const nextStatus = store.status === "active" ? "suspended" : "active"
    if (nextStatus === "suspended") {
      const confirmed = await prompt({
        title: `Suspender "${store.name}"?`,
        description:
          "A montra pública ficará temporariamente indisponível até reativação.",
        confirmText: "Suspender",
        cancelText: "Cancelar",
      })
      if (!confirmed) return
    }
    toggleStatusMutation.mutate({
      storeId: store.id,
      status: nextStatus,
    })
  }

  return (
    <div className="flex flex-col gap-y-3">
      <Container className="divide-y p-0">
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div>
            <Heading level="h1">Lojas Multi-Tenant</Heading>
            <Text size="small" className="text-ui-fg-subtle">
              Provisione lojas, configure domínios, slugs de rota e
              sincronize canais de venda Medusa.
            </Text>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="small"
              variant="secondary"
              isLoading={syncStoresMutation.isPending}
              onClick={() => syncStoresMutation.mutate()}
            >
              <ArrowPath />
              Sincronizar Canais
            </Button>
            <Button
              size="small"
              variant="primary"
              onClick={() => setCreateOpen(true)}
            >
              <Plus />
              Nova Loja
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3">
          <Tabs
            value={statusFilter}
            onValueChange={(value) => setStatusFilter(value as StatusFilter)}
          >
            <Tabs.List>
              <Tabs.Trigger value="all">
                Todas ({stores.length})
              </Tabs.Trigger>
              <Tabs.Trigger value="active">
                Ativas ({stores.filter((s) => s.status === "active").length})
              </Tabs.Trigger>
              <Tabs.Trigger value="suspended">
                Suspensas (
                {stores.filter((s) => s.status === "suspended").length})
              </Tabs.Trigger>
            </Tabs.List>
          </Tabs>

          <div className="w-full sm:w-64">
            <Input
              size="small"
              type="search"
              placeholder="Pesquisar loja, slug ou domínio..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        {isLoading ? (
          <div className="px-6 py-8">
            <Text size="small" className="text-ui-fg-subtle">
              A carregar lojas registadas...
            </Text>
          </div>
        ) : filteredStores.length === 0 ? (
          <div className="flex flex-col items-start gap-3 px-6 py-8">
            <Text size="small" weight="plus">
              {stores.length === 0
                ? "Ainda não existem lojas configuradas."
                : "Nenhuma loja corresponde aos filtros aplicados."}
            </Text>
            <Text size="small" className="text-ui-fg-subtle">
              {stores.length === 0
                ? "Crie a primeira loja ou sincronize os canais existentes para começar."
                : "Ajuste o termo de pesquisa ou limpe o filtro de estado."}
            </Text>
            {stores.length === 0 && (
              <div className="flex items-center gap-2">
                <Button
                  size="small"
                  variant="primary"
                  onClick={() => setCreateOpen(true)}
                >
                  Criar Primeira Loja
                </Button>
                <Button
                  size="small"
                  variant="secondary"
                  onClick={() => syncStoresMutation.mutate()}
                >
                  Sincronizar
                </Button>
              </div>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <Table.Header>
                <Table.Row>
                  <Table.HeaderCell>Loja &amp; Rota</Table.HeaderCell>
                  <Table.HeaderCell>Domínio Principal</Table.HeaderCell>
                  <Table.HeaderCell>Tema &amp; Revisão</Table.HeaderCell>
                  <Table.HeaderCell>Estado</Table.HeaderCell>
                  <Table.HeaderCell className="text-right">
                    Ações
                  </Table.HeaderCell>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {filteredStores.map((store) => {
                  const liveUrl = `${STOREFRONT_BASE_URL}/${store.slug}/${
                    store.default_country_code || "ao"
                  }`
                  return (
                    <Table.Row key={store.id}>
                      <Table.Cell>
                        <div className="flex flex-col">
                          <span className="txt-compact-small-plus text-ui-fg-base">
                            {store.name}
                          </span>
                          <span className="txt-compact-xsmall text-ui-fg-muted font-mono">
                            /{store.slug}/{store.default_country_code || "ao"}
                          </span>
                        </div>
                      </Table.Cell>
                      <Table.Cell>
                        <span className="txt-compact-small text-ui-fg-subtle">
                          {store.primary_domain}
                        </span>
                      </Table.Cell>
                      <Table.Cell>
                        <div className="flex items-center gap-2">
                          <Badge size="2xsmall" color="grey">
                            {store.installation?.theme_id || "sem tema"}
                          </Badge>
                          <span className="txt-compact-xsmall text-ui-fg-muted tabular-nums">
                            Rev #{store.installation?.published_revision ?? 0}
                          </span>
                        </div>
                      </Table.Cell>
                      <Table.Cell>
                        <StatusBadge
                          color={store.status === "active" ? "green" : "red"}
                        >
                          {store.status === "active" ? "Ativa" : "Suspensa"}
                        </StatusBadge>
                      </Table.Cell>
                      <Table.Cell>
                        <div className="flex items-center justify-end gap-1.5">
                          <Link to={`/themes?store=${store.id}`}>
                            <Button size="small" variant="secondary">
                              <Swatch />
                              Editor
                            </Button>
                          </Link>
                          <Button
                            size="small"
                            variant="secondary"
                            onClick={() => {
                              setEditingStore(store)
                              setEditStoreForm({
                                name: store.name,
                                slug: store.slug,
                                primary_domain: store.primary_domain,
                                default_country_code:
                                  store.default_country_code || "ao",
                              })
                            }}
                          >
                            <PencilSquare />
                            Editar
                          </Button>
                          <Button
                            size="small"
                            variant="secondary"
                            isLoading={toggleStatusMutation.isPending}
                            onClick={() => handleToggleStoreStatus(store)}
                          >
                            {store.status === "active"
                              ? "Suspender"
                              : "Reativar"}
                          </Button>
                          <a
                            href={liveUrl}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`Abrir montra pública de ${store.name}`}
                            className="text-ui-fg-subtle hover:text-ui-fg-base inline-flex h-7 w-7 items-center justify-center rounded-md"
                          >
                            <ArrowUpRightOnBox />
                          </a>
                        </div>
                      </Table.Cell>
                    </Table.Row>
                  )
                })}
              </Table.Body>
            </Table>
          </div>
        )}
      </Container>

      <FocusModal open={createOpen} onOpenChange={setCreateOpen}>
        <FocusModal.Content>
          <FocusModal.Header>
            <Heading level="h2">Criar Nova Loja Multi-Tenant</Heading>
          </FocusModal.Header>
          <FocusModal.Body className="flex flex-col gap-4 p-6">
            <div className="flex flex-col gap-1.5">
              <Label>Nome da Loja (ex: CapShop)</Label>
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
                <Text size="xsmall" className="text-ui-fg-error">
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
                <Text size="xsmall" className="text-ui-fg-error">
                  {newSlugValidation.reason}
                </Text>
              )}
              {newSlugConflict && (
                <Text size="xsmall" className="text-ui-fg-error">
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
            >
              Cancelar
            </Button>
            <Button
              variant="primary"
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

      <FocusModal
        open={Boolean(editingStore)}
        onOpenChange={(open) => {
          if (!open) setEditingStore(null)
        }}
      >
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
                <Text size="xsmall" className="text-ui-fg-error">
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
                <Text size="xsmall" className="text-ui-fg-error">
                  {editSlugValidation.reason}
                </Text>
              )}
              {editSlugConflict && (
                <Text size="xsmall" className="text-ui-fg-error">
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
              onClick={() => setEditingStore(null)}
            >
              Cancelar
            </Button>
            <Button
              variant="primary"
              disabled={!canSaveEditStore}
              isLoading={updateStoreMutation.isPending}
              onClick={() => {
                if (!editingStore) return
                updateStoreMutation.mutate({
                  storeId: editingStore.id,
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
    </div>
  )
}

export const config = defineRouteConfig({
  label: "Lojas Multi-Tenant",
})

export default SettingsStoresPage
