import { useEffect, useState } from "react"
import { useNavigate, useParams } from "react-router-dom"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { ConfirmDialog } from "@/components/shared/confirm-dialog"
import { MediaDropzone } from "@/components/shared/media-dropzone"
import { PageHeader } from "@/components/shared/page-header"
import { ResourceCard } from "@/components/shared/resource-card"
import { RichTextEditor } from "@/components/shared/rich-text-editor"
import { StatusBadge } from "@/components/shared/status-badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { adminApi } from "@/lib/sdk"
import type { AdminProduct, ProductStatus, ProductVariant } from "@/lib/types"
import { slugify } from "@/lib/utils"

type OptionDraft = {
  id: string
  title: string
  valuesRaw: string
}

export function ProductFormPage() {
  const { id } = useParams<{ id: string }>()
  const isNew = !id || id === "novo"
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const { data: existing } = useQuery({
    queryKey: ["product", id],
    queryFn: () => adminApi.getProduct(id!),
    enabled: !isNew && Boolean(id),
  })

  const { data: collections = [] } = useQuery({
    queryKey: ["collections"],
    queryFn: () => adminApi.listCollections(),
  })

  const { data: categories = [] } = useQuery({
    queryKey: ["categories"],
    queryFn: () => adminApi.listCategories(),
  })

  const { data: salesChannels = [] } = useQuery({
    queryKey: ["sales-channels"],
    queryFn: () => adminApi.listSalesChannels(),
  })

  const [title, setTitle] = useState("")
  const [handle, setHandle] = useState("")
  const [description, setDescription] = useState("")
  const [status, setStatus] = useState<ProductStatus>("published")
  const [images, setImages] = useState<string[]>([])
  const [priceAoa, setPriceAoa] = useState("15000")
  const [priceUsd, setPriceUsd] = useState("")
  const [sku, setSku] = useState("")
  const [barcode, setBarcode] = useState("")
  const [manageInventory, setManageInventory] = useState(true)
  const [inventoryQty, setInventoryQty] = useState("25")
  const [weight, setWeight] = useState("0.5")
  const [collectionId, setCollectionId] = useState<string>("none")
  const [categoryId, setCategoryId] = useState<string>("none")
  const [productType, setProductType] = useState("")
  const [tagsRaw, setTagsRaw] = useState("")
  const [selectedChannels, setSelectedChannels] = useState<string[]>(["sc_online"])
  const [options, setOptions] = useState<OptionDraft[]>([])
  const [variants, setVariants] = useState<ProductVariant[]>([])
  const [seoTitle, setSeoTitle] = useState("")
  const [seoDesc, setSeoDesc] = useState("")
  const [isDirty, setIsDirty] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    if (!existing) return
    setTitle(existing.title)
    setHandle(existing.handle)
    setDescription(existing.description || "")
    setStatus(existing.status)
    setImages(
      existing.images?.map((i) => i.url) ??
        (existing.thumbnail ? [existing.thumbnail] : [])
    )
    const firstVar = existing.variants[0]
    if (firstVar) {
      const aoa = firstVar.prices.find((p) => p.currency_code === "aoa")
      const usd = firstVar.prices.find((p) => p.currency_code === "usd")
      setPriceAoa(aoa ? String(aoa.amount) : "0")
      setPriceUsd(usd ? String(usd.amount) : "")
      setSku(firstVar.sku || "")
      setBarcode(firstVar.barcode || "")
      setManageInventory(firstVar.manage_inventory ?? true)
      setInventoryQty(String(firstVar.inventory_quantity ?? 0))
    }
    setWeight(existing.weight ? String(existing.weight) : "")
    setCollectionId(existing.collection_id || "none")
    setCategoryId(existing.categories?.[0]?.id || "none")
    setProductType(existing.type?.value || "")
    setTagsRaw((existing.tags ?? []).map((t) => t.value).join(", "))
    setSelectedChannels(
      existing.sales_channels?.map((c) => c.id) ?? ["sc_online"]
    )
    setOptions(
      existing.options.map((o) => ({
        id: o.id,
        title: o.title,
        valuesRaw: o.values.map((v) => v.value).join(", "),
      }))
    )
    setVariants(existing.variants)
    setSeoTitle((existing.metadata?.seo_title as string) || "")
    setSeoDesc((existing.metadata?.seo_description as string) || "")
    setIsDirty(false)
  }, [existing])

  const markDirty = () => setIsDirty(true)

  const handleGenerateVariants = () => {
    const cleanOptions = options
      .map((o) => ({
        title: o.title.trim(),
        values: o.valuesRaw
          .split(",")
          .map((v) => v.trim())
          .filter(Boolean),
      }))
      .filter((o) => o.title && o.values.length > 0)

    if (cleanOptions.length === 0) {
      toast.info("Adicione pelo menos uma opção e valores separados por vírgula.")
      return
    }

    const combos = cleanOptions.reduce<string[][]>(
      (acc, opt) =>
        acc.flatMap((prev) => opt.values.map((val) => [...prev, val])),
      [[]]
    )

    const baseAoa = Number(priceAoa) || 0
    const baseUsd = Number(priceUsd) || 0
    const baseQty = Number(inventoryQty) || 0

    const generated: ProductVariant[] = combos.map((combo, idx) => {
      const label = combo.join(" / ")
      const prices = [{ currency_code: "aoa", amount: baseAoa }]
      if (baseUsd > 0) prices.push({ currency_code: "usd", amount: baseUsd })
      return {
        id: `var_${Date.now().toString(36)}_${idx}`,
        title: label,
        sku: sku ? `${sku}-${idx + 1}` : `${slugify(title).slice(0, 6).toUpperCase()}-${idx + 1}`,
        inventory_quantity: baseQty,
        manage_inventory: manageInventory,
        prices,
      }
    })
    setVariants(generated)
    markDirty()
    toast.success(`${generated.length} variantes geradas.`)
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!title.trim()) {
        throw new Error("O título do produto é obrigatório.")
      }
      const computedHandle = handle.trim() || slugify(title)
      const baseAoa = Number(priceAoa) || 0
      const baseUsd = Number(priceUsd) || 0
      const basePrices = [{ currency_code: "aoa", amount: baseAoa }]
      if (baseUsd > 0) basePrices.push({ currency_code: "usd", amount: baseUsd })

      const finalVariants: ProductVariant[] =
        variants.length > 0
          ? variants
          : [
              {
                id: `var_${Date.now().toString(36)}`,
                title: "Padrão",
                sku: sku.trim() || undefined,
                barcode: barcode.trim() || undefined,
                inventory_quantity: Number(inventoryQty) || 0,
                manage_inventory: manageInventory,
                prices: basePrices,
              },
            ]

      const payload: Omit<AdminProduct, "id" | "created_at" | "updated_at"> = {
        title: title.trim(),
        handle: computedHandle,
        description: description.trim() || null,
        status,
        thumbnail: images[0] || null,
        images: images.map((url, idx) => ({ id: `img_${idx}`, url })),
        collection_id: collectionId === "none" ? null : collectionId,
        collection:
          collectionId === "none"
            ? null
            : {
                id: collectionId,
                title:
                  collections.find((c) => c.id === collectionId)?.title || "",
              },
        categories:
          categoryId === "none"
            ? []
            : [
                {
                  id: categoryId,
                  name:
                    categories.find((c) => c.id === categoryId)?.name || "",
                },
              ],
        tags: tagsRaw
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean)
          .map((value, idx) => ({ id: `tag_${idx}`, value })),
        type: productType.trim()
          ? { id: "ptyp_custom", value: productType.trim() }
          : null,
        weight: weight ? Number(weight) : null,
        sales_channels: salesChannels.filter((c) =>
          selectedChannels.includes(c.id)
        ),
        options: options
          .filter((o) => o.title.trim())
          .map((o) => ({
            id: o.id,
            title: o.title.trim(),
            values: o.valuesRaw
              .split(",")
              .map((v) => v.trim())
              .filter(Boolean)
              .map((value, idx) => ({ id: `val_${idx}`, value })),
          })),
        variants: finalVariants,
        metadata: {
          seo_title: seoTitle.trim() || undefined,
          seo_description: seoDesc.trim() || undefined,
        },
      }

      if (isNew) {
        return adminApi.createProduct(payload)
      }
      return adminApi.updateProduct(id!, payload)
    },
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ["products"] })
      queryClient.invalidateQueries({ queryKey: ["inventory"] })
      queryClient.invalidateQueries({ queryKey: ["mystore-overview"] })
      setIsDirty(false)
      toast.success(
        isNew ? "Produto criado com sucesso." : "Alterações guardadas."
      )
      if (isNew) navigate(`/produtos/${saved.id}`, { replace: true })
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Erro ao guardar produto.")
    },
  })

  const deleteMutation = useMutation({
    mutationFn: () => adminApi.deleteProduct(id!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["products"] })
      toast.success("Produto eliminado.")
      navigate("/produtos", { replace: true })
    },
    onError: () => toast.error("Não foi possível eliminar o produto."),
  })

  const effectiveSeoTitle = seoTitle.trim() || title.trim() || "Título do produto"
  const effectiveHandle = handle.trim() || slugify(title) || "produto"
  const effectiveSeoDesc =
    seoDesc.trim() ||
    description.slice(0, 155) ||
    "Adicione uma descrição para pré-visualizar como o produto aparece nos motores de busca."

  return (
    <div>
      <PageHeader
        title={isNew ? "Adicionar produto" : title || "Editar produto"}
        backHref="/produtos"
        backLabel="Voltar para Produtos"
        badge={!isNew ? <StatusBadge status={status} /> : undefined}
        isDirty={isDirty || isNew}
        saving={saveMutation.isPending}
        onSave={() => saveMutation.mutate()}
        onDiscard={() => {
          if (isNew) navigate("/produtos")
          else window.location.reload()
        }}
        actions={
          !isNew ? (
            <Button
              type="button"
              variant="outlineDanger"
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Eliminar
            </Button>
          ) : null
        }
      />

      {/* 2/3 + 1/3 Shopify Product Form Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Left Main Column */}
        <div className="space-y-5 lg:col-span-2">
          <ResourceCard>
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="prod-title">Título</Label>
                <Input
                  id="prod-title"
                  value={title}
                  onChange={(e) => {
                    const v = e.target.value
                    setTitle(v)
                    if (isNew && !handle) setHandle(slugify(v))
                    markDirty()
                  }}
                  placeholder="Ex.: T-Shirt Algodão Orgânico Horizonte"
                />
              </div>

              <div className="space-y-1.5">
                <Label>Descrição</Label>
                <RichTextEditor
                  value={description}
                  onChange={(val) => {
                    setDescription(val)
                    markDirty()
                  }}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Mídia</Label>
                <MediaDropzone
                  images={images}
                  onChange={(next) => {
                    setImages(next)
                    markDirty()
                  }}
                />
              </div>
            </div>
          </ResourceCard>

          <ResourceCard title="Preço">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="prod-aoa">Preço em Kwanzas (AOA)</Label>
                <Input
                  id="prod-aoa"
                  type="number"
                  min={0}
                  step="100"
                  prefixSlot="Kz"
                  value={priceAoa}
                  onChange={(e) => {
                    setPriceAoa(e.target.value)
                    markDirty()
                  }}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prod-usd">Preço internacional (USD, opcional)</Label>
                <Input
                  id="prod-usd"
                  type="number"
                  min={0}
                  step="1"
                  prefixSlot="$"
                  value={priceUsd}
                  onChange={(e) => {
                    setPriceUsd(e.target.value)
                    markDirty()
                  }}
                  placeholder="0.00"
                />
              </div>
            </div>
          </ResourceCard>

          <ResourceCard title="Estoque e envio">
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="prod-sku">SKU (Unidade de stock)</Label>
                  <Input
                    id="prod-sku"
                    value={sku}
                    onChange={(e) => {
                      setSku(e.target.value)
                      markDirty()
                    }}
                    placeholder="EX-001"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="prod-barcode">Código de barras</Label>
                  <Input
                    id="prod-barcode"
                    value={barcode}
                    onChange={(e) => {
                      setBarcode(e.target.value)
                      markDirty()
                    }}
                    placeholder="EAN / UPC"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="prod-weight">Peso (kg)</Label>
                  <Input
                    id="prod-weight"
                    type="number"
                    step="0.05"
                    suffixSlot="kg"
                    value={weight}
                    onChange={(e) => {
                      setWeight(e.target.value)
                      markDirty()
                    }}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-border-subtle bg-surface-subtle/50 px-3 py-2.5">
                <div>
                  <p className="text-[13px] font-medium text-fg-base">
                    Controlar quantidade em estoque
                  </p>
                  <p className="text-[11px] text-fg-subtle">
                    Atualiza o saldo automaticamente a cada venda confirmada.
                  </p>
                </div>
                <Switch
                  checked={manageInventory}
                  onCheckedChange={(v) => {
                    setManageInventory(v)
                    markDirty()
                  }}
                />
              </div>

              {manageInventory && variants.length <= 1 ? (
                <div className="max-w-[200px] space-y-1.5">
                  <Label htmlFor="prod-qty">Quantidade disponível</Label>
                  <Input
                    id="prod-qty"
                    type="number"
                    min={0}
                    value={inventoryQty}
                    onChange={(e) => {
                      setInventoryQty(e.target.value)
                      markDirty()
                    }}
                  />
                </div>
              ) : null}
            </div>
          </ResourceCard>

          <ResourceCard
            title="Variantes"
            description="Adicione opções como Tamanho ou Cor para gerar combinações com SKU e preço próprio."
            headerAction={
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => {
                  setOptions((prev) => [
                    ...prev,
                    { id: `opt_${Date.now()}`, title: "", valuesRaw: "" },
                  ])
                  markDirty()
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                Adicionar opção
              </Button>
            }
          >
            <div className="space-y-3">
              {options.map((opt, idx) => (
                <div
                  key={opt.id}
                  className="grid grid-cols-1 gap-2 rounded-lg border border-border-subtle bg-surface-subtle/40 p-3 sm:grid-cols-[1fr_1.5fr_auto]"
                >
                  <Input
                    value={opt.title}
                    onChange={(e) => {
                      const next = [...options]
                      next[idx].title = e.target.value
                      setOptions(next)
                      markDirty()
                    }}
                    placeholder="Nome (ex.: Tamanho)"
                  />
                  <Input
                    value={opt.valuesRaw}
                    onChange={(e) => {
                      const next = [...options]
                      next[idx].valuesRaw = e.target.value
                      setOptions(next)
                      markDirty()
                    }}
                    placeholder="Valores separados por vírgula (S, M, L)"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => {
                      setOptions(options.filter((_, i) => i !== idx))
                      markDirty()
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-fg-subtle" />
                  </Button>
                </div>
              ))}

              {options.length > 0 ? (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={handleGenerateVariants}
                >
                  Gerar / Atualizar tabela de variantes
                </Button>
              ) : null}

              {variants.length > 0 ? (
                <div className="overflow-x-auto rounded-lg border border-border-subtle">
                  <table className="w-full border-collapse text-left text-[12px]">
                    <thead>
                      <tr className="border-b border-border-subtle bg-surface-subtle text-fg-subtle">
                        <th className="px-3 py-2 font-medium">Variante</th>
                        <th className="px-3 py-2 font-medium">SKU</th>
                        <th className="px-3 py-2 font-medium">Preço (Kz)</th>
                        <th className="px-3 py-2 font-medium">Estoque</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-subtle">
                      {variants.map((v, vIdx) => {
                        const aoaIdx = v.prices.findIndex(
                          (p) => p.currency_code === "aoa"
                        )
                        const currentAoa =
                          aoaIdx >= 0
                            ? v.prices[aoaIdx].amount
                            : v.prices[0]?.amount ?? 0
                        return (
                          <tr key={v.id}>
                            <td className="px-3 py-2 font-medium text-fg-base">
                              {v.title}
                            </td>
                            <td className="px-3 py-2">
                              <Input
                                value={v.sku || ""}
                                onChange={(e) => {
                                  const next = [...variants]
                                  next[vIdx] = { ...v, sku: e.target.value }
                                  setVariants(next)
                                  markDirty()
                                }}
                                className="h-7 text-[12px]"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <Input
                                type="number"
                                value={currentAoa}
                                onChange={(e) => {
                                  const next = [...variants]
                                  const val = Number(e.target.value) || 0
                                  const prices = [...v.prices]
                                  if (aoaIdx >= 0) {
                                    prices[aoaIdx] = {
                                      ...prices[aoaIdx],
                                      amount: val,
                                    }
                                  } else {
                                    prices.unshift({
                                      currency_code: "aoa",
                                      amount: val,
                                    })
                                  }
                                  next[vIdx] = { ...v, prices }
                                  setVariants(next)
                                  markDirty()
                                }}
                                className="h-7 w-28 text-[12px] tabular-nums"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <Input
                                type="number"
                                value={v.inventory_quantity}
                                onChange={(e) => {
                                  const next = [...variants]
                                  next[vIdx] = {
                                    ...v,
                                    inventory_quantity:
                                      Number(e.target.value) || 0,
                                  }
                                  setVariants(next)
                                  markDirty()
                                }}
                                className="h-7 w-20 text-[12px] tabular-nums"
                              />
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </div>
          </ResourceCard>

          <ResourceCard title="Listagem em motores de busca (SEO)">
            <div className="space-y-4">
              <div className="rounded-lg border border-border-subtle bg-surface-subtle/50 p-3.5">
                <p className="text-[11px] text-fg-muted">
                  minhaloja.ao › produtos › {effectiveHandle}
                </p>
                <p className="mt-1 text-[15px] font-medium text-[#1A0DAB]">
                  {effectiveSeoTitle}
                </p>
                <p className="mt-0.5 text-[12px] text-fg-subtle line-clamp-2">
                  {effectiveSeoDesc}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="seo-title">Título da página</Label>
                    <span className="text-[11px] text-fg-muted tabular-nums">
                      {seoTitle.length}/70
                    </span>
                  </div>
                  <Input
                    id="seo-title"
                    value={seoTitle}
                    onChange={(e) => {
                      setSeoTitle(e.target.value)
                      markDirty()
                    }}
                    placeholder={title}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="seo-handle">Handle URL</Label>
                  <Input
                    id="seo-handle"
                    value={handle}
                    onChange={(e) => {
                      setHandle(slugify(e.target.value))
                      markDirty()
                    }}
                    placeholder={slugify(title) || "produto"}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="seo-desc">Meta descrição</Label>
                  <span className="text-[11px] text-fg-muted tabular-nums">
                    {seoDesc.length}/160
                  </span>
                </div>
                <Input
                  id="seo-desc"
                  value={seoDesc}
                  onChange={(e) => {
                    setSeoDesc(e.target.value)
                    markDirty()
                  }}
                  placeholder="Resumo apelativo para pesquisas no Google..."
                />
              </div>
            </div>
          </ResourceCard>
        </div>

        {/* Right Sidebar Column (1/3) */}
        <div className="space-y-5">
          <ResourceCard title="Status">
            <Select
              value={status}
              onValueChange={(v) => {
                setStatus(v as ProductStatus)
                markDirty()
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="published">Ativo</SelectItem>
                <SelectItem value="draft">Rascunho</SelectItem>
              </SelectContent>
            </Select>
          </ResourceCard>

          <ResourceCard title="Canais de vendas">
            <div className="space-y-2.5">
              {salesChannels.map((ch) => {
                const checked = selectedChannels.includes(ch.id)
                return (
                  <label
                    key={ch.id}
                    className="flex items-center gap-2.5 text-[13px] text-fg-base cursor-pointer"
                  >
                    <Checkbox
                      checked={checked}
                      onCheckedChange={(val) => {
                        setSelectedChannels((prev) =>
                          val
                            ? [...prev, ch.id]
                            : prev.filter((item) => item !== ch.id)
                        )
                        markDirty()
                      }}
                    />
                    <span>{ch.name}</span>
                  </label>
                )
              })}
            </div>
          </ResourceCard>

          <ResourceCard title="Organização do produto">
            <div className="space-y-3.5">
              <div className="space-y-1.5">
                <Label>Categoria</Label>
                <Select
                  value={categoryId}
                  onValueChange={(val) => {
                    setCategoryId(val)
                    markDirty()
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecionar categoria" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Sem categoria</SelectItem>
                    {categories.map((cat) => (
                      <SelectItem key={cat.id} value={cat.id}>
                        {cat.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Coleção</Label>
                <Select
                  value={collectionId}
                  onValueChange={(val) => {
                    setCollectionId(val)
                    markDirty()
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecionar coleção" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Sem coleção</SelectItem>
                    {collections.map((col) => (
                      <SelectItem key={col.id} value={col.id}>
                        {col.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prod-type">Tipo de produto</Label>
                <Input
                  id="prod-type"
                  value={productType}
                  onChange={(e) => {
                    setProductType(e.target.value)
                    markDirty()
                  }}
                  placeholder="Ex.: Vestuário"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prod-tags">Etiquetas (separadas por vírgula)</Label>
                <Input
                  id="prod-tags"
                  value={tagsRaw}
                  onChange={(e) => {
                    setTagsRaw(e.target.value)
                    markDirty()
                  }}
                  placeholder="Verão, Destaque"
                />
              </div>
            </div>
          </ResourceCard>
        </div>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Eliminar produto?"
        description="Esta ação é irreversível e remove o produto da loja."
        confirmLabel="Eliminar produto"
        destructive
        loading={deleteMutation.isPending}
        onConfirm={() => deleteMutation.mutate()}
      />
    </div>
  )
}
