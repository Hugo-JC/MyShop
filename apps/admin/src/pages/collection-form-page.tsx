import { useEffect, useState } from "react"
import { useNavigate, useParams } from "react-router-dom"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { PageHeader } from "@/components/shared/page-header"
import { ResourceCard } from "@/components/shared/resource-card"
import { RichTextEditor } from "@/components/shared/rich-text-editor"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { adminApi } from "@/lib/sdk"
import { slugify } from "@/lib/utils"

export function CollectionFormPage() {
  const { id } = useParams<{ id: string }>()
  const isNew = !id || id === "novo"
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const { data: collections = [] } = useQuery({
    queryKey: ["collections"],
    queryFn: () => adminApi.listCollections(),
  })

  const { data: products = [] } = useQuery({
    queryKey: ["products"],
    queryFn: () => adminApi.listProducts(),
  })

  const existing = !isNew ? collections.find((c) => c.id === id) : undefined

  const [title, setTitle] = useState("")
  const [handle, setHandle] = useState("")
  const [description, setDescription] = useState("")
  const [selectedProducts, setSelectedProducts] = useState<string[]>([])
  const [isDirty, setIsDirty] = useState(false)

  useEffect(() => {
    if (!existing) return
    setTitle(existing.title)
    setHandle(existing.handle)
    setDescription((existing.metadata?.description as string) || "")
    setSelectedProducts(
      products
        .filter((p) => p.collection_id === existing.id)
        .map((p) => p.id)
    )
    setIsDirty(false)
  }, [existing, products])

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!title.trim()) throw new Error("O título da coleção é obrigatório.")
      const created = await adminApi.createCollection({
        title: title.trim(),
        handle: handle.trim() || slugify(title),
        metadata: { description: description.trim() || undefined },
      })
      await Promise.all(
        selectedProducts.map((prodId) =>
          adminApi.updateProduct(prodId, {
            collection_id: created.id,
            collection: { id: created.id, title: created.title },
          })
        )
      )
      return created
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["collections"] })
      queryClient.invalidateQueries({ queryKey: ["products"] })
      setIsDirty(false)
      toast.success("Coleção guardada com sucesso.")
      navigate("/colecoes", { replace: true })
    },
    onError: (err) =>
      toast.error(
        err instanceof Error ? err.message : "Erro ao guardar coleção."
      ),
  })

  return (
    <div>
      <PageHeader
        title={isNew ? "Criar coleção" : title || "Editar coleção"}
        backHref="/colecoes"
        backLabel="Voltar para Coleções"
        isDirty={isDirty || isNew}
        saving={saveMutation.isPending}
        onSave={() => saveMutation.mutate()}
        onDiscard={() => navigate("/colecoes")}
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <ResourceCard>
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="col-title">Título</Label>
                <Input
                  id="col-title"
                  value={title}
                  onChange={(e) => {
                    const v = e.target.value
                    setTitle(v)
                    if (isNew && !handle) setHandle(slugify(v))
                    setIsDirty(true)
                  }}
                  placeholder="Ex.: Coleção de Verão 2026"
                />
              </div>

              <div className="space-y-1.5">
                <Label>Descrição (opcional)</Label>
                <RichTextEditor
                  value={description}
                  onChange={(val) => {
                    setDescription(val)
                    setIsDirty(true)
                  }}
                />
              </div>
            </div>
          </ResourceCard>

          <ResourceCard
            title="Produtos na coleção"
            description="Selecione os produtos do catálogo que pertencem a esta coleção."
          >
            <div className="divide-y divide-border-subtle">
              {products.map((prod) => {
                const checked = selectedProducts.includes(prod.id)
                return (
                  <label
                    key={prod.id}
                    className="flex items-center justify-between gap-3 py-2.5 cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Checkbox
                        checked={checked}
                        onCheckedChange={(val) => {
                          setSelectedProducts((prev) =>
                            val
                              ? [...prev, prod.id]
                              : prev.filter((item) => item !== prod.id)
                          )
                          setIsDirty(true)
                        }}
                      />
                      <span className="truncate text-[13px] font-medium text-fg-base">
                        {prod.title}
                      </span>
                    </div>
                    <span className="text-[11px] text-fg-muted shrink-0">
                      /{prod.handle}
                    </span>
                  </label>
                )
              })}
            </div>
          </ResourceCard>
        </div>

        <div className="space-y-5">
          <ResourceCard title="SEO e URL">
            <div className="space-y-2">
              <Label htmlFor="col-handle">Handle</Label>
              <Input
                id="col-handle"
                value={handle}
                onChange={(e) => {
                  setHandle(slugify(e.target.value))
                  setIsDirty(true)
                }}
                placeholder="colecao-verao"
              />
              <p className="text-[11px] text-fg-muted">
                minhaloja.ao/colecoes/{handle || slugify(title) || "colecao"}
              </p>
            </div>
          </ResourceCard>
        </div>
      </div>
    </div>
  )
}
