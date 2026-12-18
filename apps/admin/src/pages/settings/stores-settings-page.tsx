import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Plus, Store } from "lucide-react"
import { toast } from "sonner"
import { ResourceCard } from "@/components/shared/resource-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAuth } from "@/context/auth-context"
import { adminApi } from "@/lib/sdk"
import { slugify } from "@/lib/utils"

export function StoresSettingsPage() {
  const queryClient = useQueryClient()
  const { activeStoreName, setActiveStoreName } = useAuth()
  const [modalOpen, setModalOpen] = useState(false)
  const [name, setName] = useState("")
  const [slug, setSlug] = useState("")
  const [domain, setDomain] = useState("")

  const { data: stores = [] } = useQuery({
    queryKey: ["myshop-stores"],
    queryFn: () => adminApi.listMyshopStores(),
  })

  const createMutation = useMutation({
    mutationFn: () => {
      if (!name.trim()) throw new Error("Indique o nome da loja.")
      const finalSlug = slug.trim() || slugify(name)
      return adminApi.createMyshopStore({
        name: name.trim(),
        slug: finalSlug,
        primary_domain: domain.trim() || `${finalSlug}.myshop.ao`,
        default_country_code: "ao",
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["myshop-stores"] })
      queryClient.invalidateQueries({ queryKey: ["mystore-overview"] })
      setModalOpen(false)
      setName("")
      setSlug("")
      setDomain("")
      toast.success("Loja criada com sucesso.")
    },
    onError: (err) =>
      toast.error(err instanceof Error ? err.message : "Erro ao criar loja."),
  })

  const toggleMutation = useMutation({
    mutationFn: (id: string) => adminApi.toggleMyshopStoreStatus(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["myshop-stores"] })
      toast.success("Estado da loja atualizado.")
    },
    onError: () => toast.error("Não foi possível alterar o estado da loja."),
  })

  return (
    <>
      <ResourceCard
        title="Lojas Multi-Tenant MyShop"
        description="Gerencie as suas lojas virtuais, domínios e tema publicado."
        headerAction={
          <Button
            type="button"
            size="sm"
            variant="primary"
            onClick={() => setModalOpen(true)}
          >
            <Plus className="h-3.5 w-3.5" />
            Nova loja
          </Button>
        }
        noPadding
      >
        <div className="divide-y divide-border-subtle">
          {stores.map((store) => {
            const isSelected = activeStoreName === store.name
            return (
              <div
                key={store.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5"
              >
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-lg border border-border-base bg-surface-subtle text-fg-base">
                    <Store className="h-4 w-4" strokeWidth={1.75} />
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-fg-base">{store.name}</p>
                      <StatusBadge status={store.status} />
                    </div>
                    <p className="text-[12px] text-fg-subtle">
                      {store.primary_domain} · Tema {store.theme_id || "Horizon"}{" "}
                      (rev. {store.published_revision})
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant={isSelected ? "primary" : "secondary"}
                    onClick={() => {
                      setActiveStoreName(store.name)
                      toast.success(`Loja ativa alterada para "${store.name}".`)
                    }}
                  >
                    {isSelected ? "Loja selecionada" : "Selecionar"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={toggleMutation.isPending}
                    onClick={() => toggleMutation.mutate(store.id)}
                  >
                    {store.status === "active" ? "Suspender" : "Reativar"}
                  </Button>
                </div>
              </div>
            )
          })}
        </div>
      </ResourceCard>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Criar nova loja</DialogTitle>
            <DialogDescription>
              Adicione um novo tenant storefront ligado ao mesmo catálogo Medusa.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 p-5">
            <div className="space-y-1.5">
              <Label htmlFor="st-name">Nome da loja</Label>
              <Input
                id="st-name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value)
                  if (!slug) setSlug(slugify(e.target.value))
                }}
                placeholder="Ex.: Boutique Talatona"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="st-slug">Slug</Label>
              <Input
                id="st-slug"
                value={slug}
                onChange={(e) => setSlug(slugify(e.target.value))}
                placeholder="boutique-talatona"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="st-dom">Domínio principal</Label>
              <Input
                id="st-dom"
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                placeholder="talatona.myshop.ao"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setModalOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={createMutation.isPending}
              onClick={() => createMutation.mutate()}
            >
              {createMutation.isPending ? "A criar..." : "Criar loja"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
