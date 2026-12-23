import { defineRouteConfig } from "@medusajs/admin-sdk"
import { zodResolver } from "@hookform/resolvers/zod"
import { toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { ColumnDef } from "@tanstack/react-table"
import { AlertCircle, AlertTriangle, Boxes, Check, PackagePlus } from "../../components/icons"
import { useEffect, useMemo, useState } from "react"
import { Controller, useForm } from "react-hook-form"
import { z } from "zod"
import { DataTable } from "../../components/shared/data-table"
import { EmptyState } from "../../components/shared/empty-state"
import { FilterBar } from "../../components/shared/filter-bar"
import {
  LowStockAlertBanner,
  StockAlertBadge,
} from "../../components/shared/low-stock-alert"
import { MediaDropzone } from "../../components/shared/media-dropzone"
import { MoneyDisplay } from "../../components/shared/money-display"
import { PageHeader } from "../../components/shared/page-header"
import { ResourceCard } from "../../components/shared/resource-card"
import { RichTextEditor } from "../../components/shared/rich-text-editor"
import { Button } from "../../components/ui/button"
import { Checkbox } from "../../components/ui/checkbox"
import { Input } from "../../components/ui/input"
import { Label } from "../../components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../components/ui/tabs"
import { Textarea } from "../../components/ui/textarea"
import {
  readActiveStoreId,
  subscribeActiveStoreChange,
} from "../../lib/active-store"
import { adminApi } from "../../lib/admin-api"
import { sdk } from "../../lib/client"
import type { AdminMystoreStore } from "../../lib/design-tokens"
import {
  LOW_STOCK_THRESHOLD,
  getStockLevel,
  summarizeInventoryStock,
} from "../../lib/inventory-alerts"
import type { InventoryRow } from "../../lib/types"
import { cn } from "../../lib/utils"

const productSchema = z.object({
  title: z.string().min(2, "Indique o título do produto."),
  description: z.string().optional(),
  status: z.enum(["published", "draft"]),
  vendor: z.string().optional(),
  product_type: z.string().optional(),
  collection_title: z.string().optional(),
  tagsRaw: z.string().optional(),
  price_aoa: z.coerce.number().min(0),
  compare_at_aoa: z.coerce.number().min(0).optional(),
  cost_aoa: z.coerce.number().min(0).optional(),
  sku: z.string().min(1, "Indique o SKU."),
  inventory_quantity: z.coerce.number().min(0),
  weight_grams: z.coerce.number().min(0),
  seo_title: z.string().max(70).optional(),
  seo_description: z.string().max(160).optional(),
})

type ProductFormValues = z.infer<typeof productSchema>

const CatalogStudioPage = () => {
  const queryClient = useQueryClient()
  const [activeTab, setActiveTab] = useState<"product" | "inventory">("product")
  const [images, setImages] = useState<string[]>([])
  const [videoUrls, setVideoUrls] = useState<string[]>([])
  const [activeStoreId, setActiveStoreIdState] = useState<string>(() =>
    readActiveStoreId()
  )
  const [selectedChannelIds, setSelectedChannelIds] = useState<string[]>([])
  const [invSearch, setInvSearch] = useState("")
  const [invStockFilter, setInvStockFilter] = useState<"all" | "low" | "ok">("all")
  const [draftOnHand, setDraftOnHand] = useState<Record<string, number>>({})

  useEffect(() => {
    return subscribeActiveStoreChange((nextStoreId) => {
      setActiveStoreIdState(nextStoreId)
    })
  }, [])

  const { data: storesData } = useQuery({
    queryKey: ["mystore-stores"],
    queryFn: () =>
      sdk.client.fetch<{ stores: AdminMystoreStore[] }>("/admin/mystore/stores"),
  })

  const { data: marketsData } = useQuery({
    queryKey: ["polaris-markets"],
    queryFn: () => adminApi.getMarketsData(),
  })

  const activeStore = useMemo(() => {
    const stores = storesData?.stores ?? []
    return stores.find((s) => s.id === activeStoreId) ?? stores[0] ?? null
  }, [storesData?.stores, activeStoreId])

  const salesChannels = useMemo(
    () => (marketsData?.salesChannels ?? []).filter((sc) => !sc.is_disabled),
    [marketsData?.salesChannels]
  )

  useEffect(() => {
    if (selectedChannelIds.length > 0) return
    if (activeStore?.sales_channel_id) {
      setSelectedChannelIds([activeStore.sales_channel_id])
    } else if (salesChannels[0]?.id) {
      setSelectedChannelIds([salesChannels[0].id])
    }
  }, [activeStore?.sales_channel_id, salesChannels, selectedChannelIds.length])

  const {
    register,
    control,
    handleSubmit,
    watch,
    reset,
    formState: { isDirty, errors },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema) as any,
    defaultValues: {
      title: "",
      description: "",
      status: "published",
      vendor: "",
      product_type: "",
      collection_title: "",
      tagsRaw: "",
      price_aoa: 0,
      compare_at_aoa: 0,
      cost_aoa: 0,
      sku: "",
      inventory_quantity: 0,
      weight_grams: 0,
      seo_title: "",
      seo_description: "",
    },
  })

  const watched = watch()
  const marginAoa = Math.max(0, (watched.price_aoa || 0) - (watched.cost_aoa || 0))
  const marginPct =
    watched.price_aoa > 0 ? Math.round((marginAoa / watched.price_aoa) * 100) : 0

  const { data: inventory = [], isLoading: invLoading } = useQuery({
    queryKey: ["polaris-inventory"],
    queryFn: () => adminApi.listInventory(),
  })

  const createProductMutation = useMutation({
    mutationFn: (values: ProductFormValues) => {
      const selectedChannelNames = salesChannels
        .filter((sc) => selectedChannelIds.includes(sc.id))
        .map((sc) => sc.name)
      return adminApi.createProduct({
        title: values.title,
        description: values.description || "",
        status: values.status,
        thumbnail: images[0] ?? null,
        images,
        video_urls: videoUrls,
        vendor: values.vendor || "",
        product_type: values.product_type || "",
        collection_title: values.collection_title || null,
        tags: (values.tagsRaw || "")
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        price_aoa: values.price_aoa,
        compare_at_aoa: values.compare_at_aoa || null,
        cost_aoa: values.cost_aoa || null,
        sku: values.sku,
        inventory_quantity: values.inventory_quantity,
        weight_grams: values.weight_grams,
        sales_channels: selectedChannelNames,
        sales_channel_ids: selectedChannelIds,
        seo_title: values.seo_title || values.title,
        seo_description: values.seo_description || values.description || "",
      })
    },
    onSuccess: (created) => {
      toast.success(`Produto "${created.title}" guardado com sucesso.`)
      reset()
      setImages([])
      setVideoUrls([])
      queryClient.invalidateQueries({ queryKey: ["mystore-admin-overview"] })
      queryClient.invalidateQueries({ queryKey: ["mystore-admin-analytics"] })
    },
    onError: (err: Error) => {
      toast.error(err.message || "Não foi possível guardar o produto.")
    },
  })

  const updateInventoryMutation = useMutation({
    mutationFn: ({
      id,
      locationId,
      onHand,
    }: {
      id: string
      locationId?: string | null
      onHand: number
      committed: number
      productTitle: string
    }) => adminApi.updateInventoryOnHand(id, onHand, locationId),
    onSuccess: (_data, vars) => {
      const rowKey = `${vars.id}:${vars.locationId ?? "default"}`
      setDraftOnHand((prev) => {
        const next = { ...prev }
        delete next[rowKey]
        return next
      })
      const nextAvailable = Math.max(0, vars.onHand - vars.committed)
      if (nextAvailable <= 0) {
        toast.warning(
          `Estoque atualizado. Alerta: "${vars.productTitle}" está esgotado (0 un.).`
        )
      } else if (nextAvailable < LOW_STOCK_THRESHOLD) {
        toast.warning(
          `Estoque atualizado. Alerta de estoque baixo: "${vars.productTitle}" tem apenas ${nextAvailable} unidade(s).`
        )
      } else {
        toast.success("Estoque atualizado.")
      }
      queryClient.invalidateQueries({ queryKey: ["polaris-inventory"] })
    },
    onError: (err: Error) => {
      toast.error(err.message || "Não foi possível atualizar o estoque.")
    },
  })

  const stockSummary = useMemo(
    () => summarizeInventoryStock(inventory, LOW_STOCK_THRESHOLD),
    [inventory]
  )

  const filteredInventory = useMemo(() => {
    const q = invSearch.trim().toLowerCase()
    return inventory.filter((item) => {
      const level = getStockLevel(item.available, LOW_STOCK_THRESHOLD)
      if (invStockFilter === "low" && level === "in_stock") return false
      if (invStockFilter === "ok" && level !== "in_stock") return false
      if (!q) return true
      return (
        item.product_title.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.location_name.toLowerCase().includes(q)
      )
    })
  }, [inventory, invSearch, invStockFilter])

  const inventoryColumns = useMemo<ColumnDef<InventoryRow, unknown>[]>(
    () => [
      {
        accessorKey: "product_title",
        header: "Produto / Variante",
        cell: ({ row }) => {
          const level = getStockLevel(row.original.available, LOW_STOCK_THRESHOLD)
          return (
            <div className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-medium text-[var(--fg-base)]">
                  {row.original.product_title}
                </p>
                {level !== "in_stock" && (
                  <StockAlertBadge quantity={row.original.available} />
                )}
              </div>
              <p className="text-[12px] text-[var(--fg-subtle)]">
                {row.original.variant_title} · SKU{" "}
                <span className="font-mono">{row.original.sku}</span>
              </p>
            </div>
          )
        },
      },
      {
        accessorKey: "location_name",
        header: "Local",
      },
      {
        accessorKey: "committed",
        header: "Comprometido",
        meta: { align: "right" },
        cell: ({ row }) => (
          <span className="font-mono tabular-nums text-[var(--fg-subtle)]">
            {row.original.committed}
          </span>
        ),
      },
      {
        accessorKey: "available",
        header: "Disponível",
        meta: { align: "right" },
        cell: ({ row }) => {
          const qty = row.original.available
          const level = getStockLevel(qty, LOW_STOCK_THRESHOLD)
          return (
            <span
              className={cn(
                "inline-flex items-center justify-end gap-1 font-mono font-semibold tabular-nums",
                level === "out_of_stock" && "text-[var(--myshop-danger)]",
                level === "low_stock" && "text-[var(--myshop-attention)]",
                level === "in_stock" && "text-[var(--fg-base)]"
              )}
              title={
                level === "out_of_stock"
                  ? "Produto esgotado"
                  : level === "low_stock"
                    ? `Estoque baixo (inferior a ${LOW_STOCK_THRESHOLD} unidades)`
                    : undefined
              }
            >
              {level === "out_of_stock" && (
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-label="Esgotado" />
              )}
              {level === "low_stock" && (
                <AlertTriangle
                  className="h-3.5 w-3.5 shrink-0"
                  aria-label="Estoque baixo"
                />
              )}
              <span>{qty}</span>
            </span>
          )
        },
      },
      {
        accessorKey: "incoming",
        header: "A receber",
        meta: { align: "right" },
        cell: ({ row }) => (
          <span className="font-mono tabular-nums text-[var(--fg-subtle)]">
            {row.original.incoming}
          </span>
        ),
      },
      {
        accessorKey: "on_hand",
        header: "Em estoque",
        meta: { align: "right" },
        cell: ({ row }) => {
          const rowKey = `${row.original.id}:${row.original.location_id ?? "default"}`
          const val = draftOnHand[rowKey] ?? row.original.on_hand
          const changed = val !== row.original.on_hand
          const previewAvailable = Math.max(0, val - row.original.committed)
          const previewLevel = getStockLevel(previewAvailable, LOW_STOCK_THRESHOLD)
          return (
            <div className="inline-flex items-center justify-end gap-1.5">
              <Input
                type="number"
                min={0}
                value={val}
                aria-label={`Estoque de ${row.original.product_title}`}
                onChange={(e) =>
                  setDraftOnHand((prev) => ({
                    ...prev,
                    [rowKey]: Number(e.target.value),
                  }))
                }
                className={cn(
                  "h-7 w-20 text-right font-mono tabular-nums",
                  previewLevel === "out_of_stock" &&
                    "border-[var(--myshop-danger-solid)]/60 text-[var(--myshop-danger)] focus-visible:ring-[var(--myshop-danger-solid)]/40",
                  previewLevel === "low_stock" &&
                    "border-[var(--myshop-attention-solid)]/70 text-[var(--myshop-attention)] focus-visible:ring-[var(--myshop-attention-solid)]/40"
                )}
              />
              {changed && (
                <button
                  type="button"
                  aria-label="Aplicar estoque"
                  onClick={() =>
                    updateInventoryMutation.mutate({
                      id: row.original.id,
                      locationId: row.original.location_id,
                      onHand: val,
                      committed: row.original.committed,
                      productTitle: row.original.product_title,
                    })
                  }
                  className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] bg-[var(--button-inverted)] text-[var(--button-inverted-fg)] transition-opacity hover:opacity-90 cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )
        },
      },
    ],
    [draftOnHand, updateInventoryMutation]
  )

  const toggleChannel = (channelId: string) => {
    setSelectedChannelIds((prev) =>
      prev.includes(channelId)
        ? prev.filter((c) => c !== channelId)
        : [...prev, channelId]
    )
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Catálogo & Estoque"
        subtitle="Criação de produtos em Kwanza (AOA) e controlo de inventário por armazém."
        backTo="/products"
        dirty={activeTab === "product" && isDirty}
        saving={createProductMutation.isPending}
        onDiscard={() => reset()}
        onSave={handleSubmit((values) => createProductMutation.mutate(values))}
        primaryAction={
          activeTab === "product" ? (
            <Button
              variant="primary"
              size="md"
              loading={createProductMutation.isPending}
              onClick={handleSubmit((values) => createProductMutation.mutate(values))}
            >
              Guardar produto
            </Button>
          ) : undefined
        }
      />

      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as "product" | "inventory")}
      >
        <TabsList>
          <TabsTrigger value="product">Adicionar produto</TabsTrigger>
          <TabsTrigger value="inventory" className="gap-1.5">
            <span>Estoque ({inventory.length})</span>
            {stockSummary.totalAlerts > 0 && (
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-[6px] px-1.5 py-0.5 text-[11px] font-semibold leading-none tabular-nums",
                  stockSummary.outOfStockItems.length > 0
                    ? "bg-[var(--myshop-danger-solid)] text-white"
                    : "bg-[var(--myshop-attention-solid)] text-[#251a00]"
                )}
                title={`${stockSummary.totalAlerts} item(ns) com menos de ${LOW_STOCK_THRESHOLD} unidades`}
              >
                <AlertTriangle className="h-3 w-3" />
                <span>{stockSummary.totalAlerts}</span>
              </span>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="product">
          <form
            onSubmit={handleSubmit((values) => createProductMutation.mutate(values))}
            className="grid grid-cols-1 gap-4 lg:grid-cols-12"
          >
            <div className="flex flex-col gap-4 lg:col-span-8">
              <ResourceCard>
                <div className="flex flex-col gap-4">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="prod-title">Título</Label>
                    <Input
                      id="prod-title"
                      placeholder="Camisa de Linho Luanda"
                      {...register("title")}
                    />
                    {errors.title && (
                      <p className="text-[12px] text-[var(--myshop-danger)]">
                        {errors.title.message}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label>Descrição</Label>
                    <Controller
                      control={control}
                      name="description"
                      render={({ field }) => (
                        <RichTextEditor
                          value={field.value || ""}
                          onChange={field.onChange}
                        />
                      )}
                    />
                  </div>
                </div>
              </ResourceCard>

              <ResourceCard title="Mídia">
                <MediaDropzone
                  images={images}
                  onChange={setImages}
                  storeSlug={activeStore?.slug}
                  folder="products"
                  preset="product"
                  videoUrls={videoUrls}
                  onVideoUrlsChange={setVideoUrls}
                />
              </ResourceCard>

              <ResourceCard title="Preços (AOA)">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="prod-price">Preço (Kz)</Label>
                    <Input
                      id="prod-price"
                      type="number"
                      className="font-mono tabular-nums"
                      {...register("price_aoa")}
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="prod-compare">Comparação de preços (Kz)</Label>
                    <Input
                      id="prod-compare"
                      type="number"
                      className="font-mono tabular-nums"
                      {...register("compare_at_aoa")}
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="prod-cost">Custo por item (Kz)</Label>
                    <Input
                      id="prod-cost"
                      type="number"
                      className="font-mono tabular-nums"
                      {...register("cost_aoa")}
                    />
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-4 border-t border-[var(--border-base)] pt-4 text-[13px]">
                  <div>
                    <span className="text-[12px] text-[var(--fg-subtle)]">Lucro estimado</span>
                    <div className="mt-0.5 font-semibold text-[var(--fg-base)]">
                      <MoneyDisplay amount={marginAoa} />
                    </div>
                  </div>
                  <div>
                    <span className="text-[12px] text-[var(--fg-subtle)]">Margem</span>
                    <p className="mt-0.5 font-mono font-semibold text-[var(--fg-base)] tabular-nums">
                      {marginPct}%
                    </p>
                  </div>
                </div>
              </ResourceCard>

              <ResourceCard title="Estoque e Frete">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="prod-sku">SKU (Unidade de manutenção)</Label>
                    <Input id="prod-sku" className="font-mono" {...register("sku")} />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="prod-qty">Quantidade disponível</Label>
                    <Input
                      id="prod-qty"
                      type="number"
                      className={cn(
                        "font-mono tabular-nums",
                        Number(watched.inventory_quantity ?? 0) < LOW_STOCK_THRESHOLD &&
                          "border-[var(--myshop-attention-solid)]/70 focus-visible:ring-[var(--myshop-attention-solid)]/40"
                      )}
                      {...register("inventory_quantity")}
                    />
                    {Number(watched.inventory_quantity ?? 0) < LOW_STOCK_THRESHOLD && (
                      <p className="inline-flex items-center gap-1 text-[12px] text-[var(--myshop-attention)]">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          {Number(watched.inventory_quantity ?? 0) <= 0
                            ? "Produto iniciará como esgotado."
                            : `Quantidade inferior a ${LOW_STOCK_THRESHOLD} unidades (estoque baixo).`}
                        </span>
                      </p>
                    )}
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="prod-weight">Peso do produto (g)</Label>
                    <Input
                      id="prod-weight"
                      type="number"
                      className="font-mono tabular-nums"
                      {...register("weight_grams")}
                    />
                  </div>
                </div>
              </ResourceCard>

              <ResourceCard
                title="Listagem nos mecanismos de pesquisa"
                description="Pré-visualização do resultado no Google para este produto."
              >
                <div className="flex flex-col gap-4">
                  <div className="rounded-[12px] border-0 bg-[var(--myshop-surface-subtle)] p-3.5">
                    <p className="text-[12px] text-[var(--myshop-success)]">
                      {activeStore?.primary_domain || "a-sua-loja.ao"} &gt; products &gt;{" "}
                      {(watched.title || "novo-produto")
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, "-")}
                    </p>
                    <p className="mt-0.5 text-[15px] font-medium text-[var(--myshop-brand)]">
                      {watched.seo_title || watched.title || "Título do produto"}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-[12.5px] text-[var(--fg-subtle)]">
                      {watched.seo_description ||
                        watched.description ||
                        "Descrição otimizada para motores de pesquisa."}
                    </p>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="seo-title">Título da página</Label>
                      <span className="text-[11.5px] text-[var(--fg-muted)] tabular-nums">
                        {(watched.seo_title || "").length}/70
                      </span>
                    </div>
                    <Input id="seo-title" maxLength={70} {...register("seo_title")} />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="seo-desc">Meta descrição</Label>
                      <span className="text-[11.5px] text-[var(--fg-muted)] tabular-nums">
                        {(watched.seo_description || "").length}/160
                      </span>
                    </div>
                    <Textarea
                      id="seo-desc"
                      maxLength={160}
                      {...register("seo_description")}
                    />
                  </div>
                </div>
              </ResourceCard>
            </div>

            <div className="flex flex-col gap-4 lg:col-span-4">
              <ResourceCard title="Status">
                <Controller
                  control={control}
                  name="status"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="published">Ativo</SelectItem>
                        <SelectItem value="draft">Rascunho</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </ResourceCard>

              <ResourceCard title="Publicação (Canais de vendas)">
                {salesChannels.length === 0 ? (
                  <p className="text-[12.5px] text-[var(--fg-subtle)]">
                    Nenhum canal de vendas ativo encontrado na base de dados.
                  </p>
                ) : (
                  <div className="flex flex-col gap-2.5">
                    {salesChannels.map((ch) => (
                      <label
                        key={ch.id}
                        className="flex items-center gap-2.5 text-[13px] text-[var(--fg-base)] cursor-pointer"
                      >
                        <Checkbox
                          checked={selectedChannelIds.includes(ch.id)}
                          onCheckedChange={() => toggleChannel(ch.id)}
                        />
                        <span>{ch.name}</span>
                      </label>
                    ))}
                  </div>
                )}
              </ResourceCard>

              <ResourceCard title="Organização de produtos">
                <div className="flex flex-col gap-3">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="prod-type">Tipo</Label>
                    <Input id="prod-type" {...register("product_type")} />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="prod-vendor">Fabricante</Label>
                    <Input id="prod-vendor" {...register("vendor")} />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="prod-collection">Coleções</Label>
                    <Input id="prod-collection" {...register("collection_title")} />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="prod-tags">Tags (separadas por vírgula)</Label>
                    <Input id="prod-tags" {...register("tagsRaw")} />
                  </div>
                </div>
              </ResourceCard>
            </div>
          </form>
        </TabsContent>

        <TabsContent value="inventory">
          <div className="flex flex-col gap-4">
            <LowStockAlertBanner
              summary={stockSummary}
              isFiltered={invStockFilter === "low"}
              onToggleFilter={() =>
                setInvStockFilter((prev) => (prev === "low" ? "all" : "low"))
              }
            />
            <ResourceCard noPadding>
              <FilterBar
                tabs={[
                  { id: "all", label: "Todos", count: inventory.length },
                  {
                    id: "low",
                    label: "Estoque baixo",
                    count: stockSummary.totalAlerts,
                  },
                  {
                    id: "ok",
                    label: "Em estoque",
                    count: stockSummary.inStockItems.length,
                  },
                ]}
                activeTab={invStockFilter}
                onTabChange={(tab) => setInvStockFilter(tab as "all" | "low" | "ok")}
                searchValue={invSearch}
                onSearchChange={setInvSearch}
                searchPlaceholder="Pesquisar SKU, produto ou armazém..."
              />
              <DataTable
                data={filteredInventory}
                columns={inventoryColumns}
                loading={invLoading}
                getRowClassName={(row) => {
                  const level = getStockLevel(row.available, LOW_STOCK_THRESHOLD)
                  if (level === "out_of_stock") {
                    return "bg-[var(--myshop-danger-subtle)]/40 hover:bg-[var(--myshop-danger-subtle)]/60 shadow-[inset_3px_0_0_var(--myshop-danger-solid)]"
                  }
                  if (level === "low_stock") {
                    return "bg-[var(--myshop-attention-subtle)]/35 hover:bg-[var(--myshop-attention-subtle)]/55 shadow-[inset_3px_0_0_var(--myshop-attention-solid)]"
                  }
                  return undefined
                }}
                emptyState={
                  <EmptyState
                    icon={<Boxes className="h-5 w-5" />}
                    title={
                      invStockFilter === "low"
                        ? "Nenhum alerta de estoque baixo"
                        : "Nenhum estoque encontrado"
                    }
                    description={
                      invStockFilter === "low"
                        ? `Todos os itens têm ${LOW_STOCK_THRESHOLD} ou mais unidades disponíveis.`
                        : "Tente alterar os filtros ou o termo de pesquisa."
                    }
                    actionLabel={
                      invStockFilter !== "all" || invSearch
                        ? "Mostrar todos"
                        : undefined
                    }
                    onAction={() => {
                      setInvSearch("")
                      setInvStockFilter("all")
                    }}
                  />
                }
              />
            </ResourceCard>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}

export const config = defineRouteConfig({
  label: "Catálogo & Estoque",
  icon: PackagePlus,
  nested: "/products",
})

export default CatalogStudioPage
