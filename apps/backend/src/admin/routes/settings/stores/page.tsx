import { defineRouteConfig } from "@medusajs/admin-sdk"
import { toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { ColumnDef } from "@tanstack/react-table"
import {
  ArrowUpRight,
  Paintbrush,
  Pencil,
  Plus,
  RefreshCw,
  Store,
  Trash2,
} from "../../../components/icons"
import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { ConfirmDialog } from "../../../components/shared/confirm-dialog"
import { DataTable } from "../../../components/shared/data-table"
import { EmptyState } from "../../../components/shared/empty-state"
import { FilterBar } from "../../../components/shared/filter-bar"
import { PageHeader } from "../../../components/shared/page-header"
import { ResourceCard } from "../../../components/shared/resource-card"
import { StatusBadge } from "../../../components/shared/status-badge"
import { Button } from "../../../components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../../components/ui/dialog"
import { Input } from "../../../components/ui/input"
import { Label } from "../../../components/ui/label"
import { sdk } from "../../../lib/client"
import {
  normalizeAdminNameKey,
  slugifyAdminInput,
  STOREFRONT_BASE_URL,
  validateAdminSlug,
  type AdminMystoreStore,
} from "../../../lib/design-tokens"
import {
  loadSandboxData,
  markSandboxFallbackActive,
  saveSandboxData,
} from "../../../lib/sandbox-store"

type StatusFilter = "all" | "active" | "suspended"

const SettingsStoresPage = () => {
  const queryClient = useQueryClient()

  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all")
  const [createOpen, setCreateOpen] = useState(
    () =>
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("create") === "1"
  )
  const [editingStore, setEditingStore] = useState<AdminMystoreStore | null>(
    null
  )
  const [confirmSuspendStore, setConfirmSuspendStore] =
    useState<AdminMystoreStore | null>(null)
  const [confirmDeleteStore, setConfirmDeleteStore] =
    useState<AdminMystoreStore | null>(null)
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
    queryFn: async () => {
      try {
        const res = await sdk.client.fetch<{ stores: AdminMystoreStore[] }>(
          "/admin/mystore/stores"
        )
        markSandboxFallbackActive(false)
        return res
      } catch {
        const db = loadSandboxData()
        markSandboxFallbackActive(true)
        return { stores: db.stores }
      }
    },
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
    mutationFn: async (payload: typeof newStore) => {
      try {
        return await sdk.client.fetch<{ store: AdminMystoreStore }>(
          "/admin/mystore/stores",
          { method: "POST", body: payload }
        )
      } catch {
        const db = loadSandboxData()
        const created: AdminMystoreStore = {
          id: `store_${Date.now()}`,
          name: payload.name,
          slug: payload.slug,
          status: "active",
          primary_domain: payload.primary_domain || `${payload.slug}.myshop.ao`,
          sales_channel_id: "sc_online",
          default_country_code: payload.default_country_code || "ao",
          installation: null,
          publications: [],
        }
        db.stores = [created, ...db.stores]
        saveSandboxData(db)
        return { store: created }
      }
    },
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
    },
    onError: (err: Error) => {
      toast.error(err.message || "Falha ao criar loja.")
    },
  })

  const updateStoreMutation = useMutation({
    mutationFn: async (payload: {
      storeId: string
      name: string
      slug: string
      primary_domain: string
      default_country_code: string
    }) => {
      try {
        return await sdk.client.fetch<{ store: AdminMystoreStore }>(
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
        )
      } catch {
        const db = loadSandboxData()
        let updated: AdminMystoreStore | undefined
        db.stores = db.stores.map((s) => {
          if (s.id !== payload.storeId) return s
          updated = {
            ...s,
            name: payload.name,
            slug: payload.slug,
            primary_domain: payload.primary_domain,
            default_country_code: payload.default_country_code,
          }
          return updated
        })
        saveSandboxData(db)
        return { store: updated! }
      }
    },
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
    mutationFn: async (payload: {
      storeId: string
      status: "active" | "suspended"
    }) => {
      try {
        return await sdk.client.fetch(
          `/admin/mystore/stores/${payload.storeId}/status`,
          { method: "POST", body: { status: payload.status } }
        )
      } catch {
        const db = loadSandboxData()
        db.stores = db.stores.map((s) =>
          s.id === payload.storeId ? { ...s, status: payload.status } : s
        )
        saveSandboxData(db)
        return { ok: true }
      }
    },
    onSuccess: () => {
      toast.success("Estado da loja atualizado.")
      setConfirmSuspendStore(null)
      queryClient.invalidateQueries({ queryKey: ["mystore-stores"] })
      queryClient.invalidateQueries({ queryKey: ["mystore-admin-overview"] })
    },
    onError: (err: Error) => {
      toast.error(err.message || "Falha ao alterar estado da loja.")
    },
  })

  const deleteStoreMutation = useMutation({
    mutationFn: async (storeId: string) => {
      try {
        return await sdk.client.fetch<{
          deleted: boolean
          store_id: string
          name: string
          slug: string
        }>(`/admin/mystore/stores/${storeId}`, { method: "DELETE" })
      } catch (err) {
        const status = (err as { status?: unknown })?.status
        if (typeof status === "number") {
          throw err
        }
        const db = loadSandboxData()
        const removed = db.stores.find((s) => s.id === storeId)
        db.stores = db.stores.filter((s) => s.id !== storeId)
        saveSandboxData(db)
        return {
          deleted: true,
          store_id: storeId,
          name: removed?.name ?? "",
          slug: removed?.slug ?? "",
        }
      }
    },
    onSuccess: (res) => {
      toast.success(
        res.name
          ? `Loja ${res.name} eliminada definitivamente. O nome e o slug já estão disponíveis.`
          : "Loja eliminada definitivamente."
      )
      if (editingStore?.id === res.store_id) {
        setEditingStore(null)
      }
      setConfirmDeleteStore(null)
      queryClient.invalidateQueries({ queryKey: ["mystore-stores"] })
      queryClient.invalidateQueries({ queryKey: ["mystore-admin-overview"] })
    },
    onError: (err: Error) => {
      toast.error(err.message || "Falha ao eliminar loja.")
    },
  })

  const syncStoresMutation = useMutation({
    mutationFn: async () => {
      try {
        return await sdk.client.fetch<{ synced_count: number }>(
          "/admin/mystore/stores/sync",
          { method: "POST" }
        )
      } catch {
        const db = loadSandboxData()
        return { synced_count: db.stores.length }
      }
    },
    onSuccess: (res) => {
      toast.success(`Lojas sincronizadas (${res.synced_count}).`)
      queryClient.invalidateQueries({ queryKey: ["mystore-stores"] })
      queryClient.invalidateQueries({ queryKey: ["mystore-admin-overview"] })
    },
    onError: (err: Error) => {
      toast.error(err.message || "Falha ao sincronizar lojas.")
    },
  })

  const columns = useMemo<ColumnDef<AdminMystoreStore, unknown>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Loja & Rota",
        cell: ({ row }) => (
          <div>
            <p className="font-semibold text-[var(--fg-base)]">{row.original.name}</p>
            <p className="font-mono text-[11.5px] text-[var(--fg-subtle)]">
              /{row.original.slug}/{row.original.default_country_code || "ao"}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "primary_domain",
        header: "Domínio Principal",
        cell: ({ row }) => (
          <span className="text-[var(--fg-subtle)]">{row.original.primary_domain}</span>
        ),
      },
      {
        id: "theme",
        header: "Tema & Revisão",
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <span className="rounded-[8px] border-0 bg-[var(--myshop-surface-subtle)] px-2 py-0.5 font-mono text-[11.5px] text-[var(--fg-base)]">
              {row.original.installation?.theme_id || "sem tema"}
            </span>
            <span className="text-[12px] text-[var(--fg-subtle)] tabular-nums">
              Rev #{row.original.installation?.published_revision ?? 0}
            </span>
          </div>
        ),
      },
      {
        accessorKey: "status",
        header: "Estado",
        cell: ({ row }) => (
          <StatusBadge
            tone={row.original.status === "active" ? "green" : "red"}
          >
            {row.original.status === "active" ? "Ativa" : "Suspensa"}
          </StatusBadge>
        ),
      },
      {
        id: "actions",
        header: "Ações",
        meta: { align: "right" },
        cell: ({ row }) => {
          const store = row.original
          const liveUrl = `${STOREFRONT_BASE_URL}/${store.slug}/${
            store.default_country_code || "ao"
          }`
          return (
            <div className="inline-flex items-center justify-end gap-1.5">
              <Button asChild size="sm" variant="secondary">
                <Link to={`/themes?store=${store.id}`}>
                  <Paintbrush className="h-3.5 w-3.5" />
                  Editor
                </Link>
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setEditingStore(store)
                  setEditStoreForm({
                    name: store.name,
                    slug: store.slug,
                    primary_domain: store.primary_domain,
                    default_country_code: store.default_country_code || "ao",
                  })
                }}
              >
                <Pencil className="h-3.5 w-3.5" />
                Editar
              </Button>
              <Button
                size="sm"
                variant="secondary"
                loading={toggleStatusMutation.isPending}
                onClick={() => {
                  if (store.status === "active") {
                    setConfirmSuspendStore(store)
                  } else {
                    toggleStatusMutation.mutate({
                      storeId: store.id,
                      status: "active",
                    })
                  }
                }}
              >
                {store.status === "active" ? "Suspender" : "Reativar"}
              </Button>
              <Button
                size="sm"
                variant="secondary"
                aria-label={`Eliminar loja ${store.name} definitivamente`}
                title="Eliminar definitivamente"
                className="text-[var(--myshop-danger)] hover:bg-[var(--myshop-danger-subtle)]"
                onClick={() => setConfirmDeleteStore(store)}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Eliminar
              </Button>
              <a
                href={liveUrl}
                target="_blank"
                rel="noreferrer"
                aria-label={`Abrir montra pública de ${store.name}`}
                className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] border-0 shadow-[var(--buttons-neutral)] bg-[var(--bg-base)] text-[var(--fg-subtle)] hover:bg-[var(--myshop-surface-subtle)] hover:text-[var(--fg-base)]"
              >
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            </div>
          )
        },
      },
    ],
    [toggleStatusMutation]
  )

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Lojas"
        subtitle="Provisione lojas, configure domínios, slugs de rota e sincronize canais de venda."
        secondaryActions={
          <Button
            size="md"
            variant="secondary"
            loading={syncStoresMutation.isPending}
            onClick={() => syncStoresMutation.mutate()}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Sincronizar Canais
          </Button>
        }
        primaryAction={
          <Button
            size="md"
            variant="primary"
            onClick={() => setCreateOpen(true)}
          >
            <Plus className="h-3.5 w-3.5" />
            Nova Loja
          </Button>
        }
      />

      <ResourceCard noPadding>
        <FilterBar
          tabs={[
            { id: "all", label: "Todas", count: stores.length },
            {
              id: "active",
              label: "Ativas",
              count: stores.filter((s) => s.status === "active").length,
            },
            {
              id: "suspended",
              label: "Suspensas",
              count: stores.filter((s) => s.status === "suspended").length,
            },
          ]}
          activeTab={statusFilter}
          onTabChange={(v) => setStatusFilter(v as StatusFilter)}
          searchValue={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="Pesquisar loja, slug ou domínio..."
        />

        <DataTable
          data={filteredStores}
          columns={columns}
          loading={isLoading}
          emptyState={
            <EmptyState
              icon={<Store className="h-5 w-5" />}
              title={
                stores.length === 0
                  ? "Ainda não existem lojas configuradas"
                  : "Nenhuma loja corresponde aos filtros"
              }
              description="Crie a primeira loja ou sincronize os canais existentes para publicar a sua montra."
              actionLabel="Nova Loja"
              onAction={() => setCreateOpen(true)}
            />
          }
        />
      </ResourceCard>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Criar nova loja</DialogTitle>
            <DialogDescription>
              Defina o nome público, slug de rota e domínio da loja.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4 p-5">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="new-store-name">Nome da Loja</Label>
              <Input
                id="new-store-name"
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
                        ? `${autoSlug}.myshop.ao`
                        : "",
                  }))
                }}
              />
              {newStoreNameConflict && (
                <p className="text-[12px] text-[var(--myshop-danger)]">
                  O nome &quot;{cleanedNewStoreName}&quot; já está em uso.
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="new-store-slug">Slug da URL (minúsculas)</Label>
              <Input
                id="new-store-slug"
                value={newStore.slug}
                placeholder="capshop"
                className="font-mono"
                onChange={(e) => {
                  setSlugTouched(true)
                  setNewStore((p) => ({
                    ...p,
                    slug: e.target.value.replace(/[^a-zA-Z0-9-]/g, ""),
                  }))
                }}
              />
              {!newSlugValidation.valid && (
                <p className="text-[12px] text-[var(--myshop-danger)]">
                  {newSlugValidation.reason}
                </p>
              )}
              {newSlugConflict && (
                <p className="text-[12px] text-[var(--myshop-danger)]">
                  O slug &apos;{newStore.slug}&apos; já está em uso.
                </p>
              )}
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2 flex flex-col gap-1.5">
                <Label htmlFor="new-store-domain">Domínio Principal</Label>
                <Input
                  id="new-store-domain"
                  value={newStore.primary_domain}
                  placeholder="capshop.myshop.ao"
                  onChange={(e) =>
                    setNewStore((p) => ({
                      ...p,
                      primary_domain: e.target.value,
                    }))
                  }
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="new-store-country">País (ISO 2)</Label>
                <Input
                  id="new-store-country"
                  value={newStore.default_country_code}
                  maxLength={2}
                  className="font-mono uppercase"
                  onChange={(e) =>
                    setNewStore((p) => ({
                      ...p,
                      default_country_code: e.target.value.toLowerCase(),
                    }))
                  }
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancelar
            </Button>
            <Button
              variant="primary"
              disabled={!canCreateStore}
              loading={createStoreMutation.isPending}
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
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(editingStore)}
        onOpenChange={(open) => {
          if (!open) setEditingStore(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar Dados da Loja</DialogTitle>
            <DialogDescription>
              Atualize o nome, identificador de URL ou domínio associado.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4 p-5">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="edit-store-name">Nome da Loja</Label>
              <Input
                id="edit-store-name"
                value={editStoreForm.name}
                onChange={(e) =>
                  setEditStoreForm((p) => ({ ...p, name: e.target.value }))
                }
              />
              {editStoreNameConflict && (
                <p className="text-[12px] text-[var(--myshop-danger)]">
                  Este nome já pertence à loja &quot;{editStoreNameConflict.name}
                  &quot;.
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="edit-store-slug">Slug</Label>
              <Input
                id="edit-store-slug"
                value={editStoreForm.slug}
                className="font-mono"
                onChange={(e) =>
                  setEditStoreForm((p) => ({
                    ...p,
                    slug: e.target.value.replace(/[^a-zA-Z0-9-]/g, ""),
                  }))
                }
              />
              {!editSlugValidation.valid && (
                <p className="text-[12px] text-[var(--myshop-danger)]">
                  {editSlugValidation.reason}
                </p>
              )}
              {editSlugConflict && (
                <p className="text-[12px] text-[var(--myshop-danger)]">
                  Slug já em uso por outra loja.
                </p>
              )}
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2 flex flex-col gap-1.5">
                <Label htmlFor="edit-store-domain">Domínio</Label>
                <Input
                  id="edit-store-domain"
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
                <Label htmlFor="edit-store-country">País (ISO 2)</Label>
                <Input
                  id="edit-store-country"
                  value={editStoreForm.default_country_code}
                  maxLength={2}
                  className="font-mono uppercase"
                  onChange={(e) =>
                    setEditStoreForm((p) => ({
                      ...p,
                      default_country_code: e.target.value.toLowerCase(),
                    }))
                  }
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setEditingStore(null)}>
              Cancelar
            </Button>
            <Button
              variant="primary"
              disabled={!canSaveEditStore}
              loading={updateStoreMutation.isPending}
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
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(confirmDeleteStore)}
        onOpenChange={(open) => {
          if (!open) setConfirmDeleteStore(null)
        }}
        title={`Eliminar "${confirmDeleteStore?.name ?? ""}" definitivamente?`}
        description={`A loja /${confirmDeleteStore?.slug ?? ""}, o tema, as publicações, o domínio e os dados associados serão apagados sem possibilidade de recuperação. O nome "${confirmDeleteStore?.name ?? ""}" e o slug "${confirmDeleteStore?.slug ?? ""}" ficam livres para outra loja usar.`}
        confirmLabel="Eliminar definitivamente"
        destructive
        loading={deleteStoreMutation.isPending}
        onConfirm={() => {
          if (!confirmDeleteStore) return
          deleteStoreMutation.mutate(confirmDeleteStore.id)
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmSuspendStore)}
        onOpenChange={(open) => {
          if (!open) setConfirmSuspendStore(null)
        }}
        title={`Suspender "${confirmSuspendStore?.name ?? ""}"?`}
        description="A montra pública ficará temporariamente indisponível até reativação."
        confirmLabel="Suspender loja"
        destructive
        loading={toggleStatusMutation.isPending}
        onConfirm={() => {
          if (!confirmSuspendStore) return
          toggleStatusMutation.mutate({
            storeId: confirmSuspendStore.id,
            status: "suspended",
          })
        }}
      />
    </div>
  )
}

export const config = defineRouteConfig({
  label: "Lojas",
})

export default SettingsStoresPage
