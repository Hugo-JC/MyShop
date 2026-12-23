import { sdk } from "./client"
import { markSandboxFallbackActive } from "./sandbox-store"
import type {
  AnalyticsRangeKey,
  AnalyticsResponse,
  CollectionItem,
  CustomerItem,
  DraftOrderItem,
  IntegrationsHealthResponse,
  InventoryRow,
  MarketRegionItem,
  OverviewOrderRow,
  OverviewResponse,
  PriceListItem,
  ProductItem,
  PromotionItem,
  SalesChannelItem,
} from "./types"

function clearSandboxFlag() {
  markSandboxFallbackActive(false)
}

function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : []
}

type RawRecord = Record<string, unknown>

export const adminApi = {
  async getOverview(storeId?: string): Promise<OverviewResponse & { _source: "live" }> {
    const query = new URLSearchParams()
    if (storeId && storeId.trim()) {
      query.set("store_id", storeId.trim())
    }
    const qs = query.toString()
    const path = qs ? `/admin/mystore/overview?${qs}` : "/admin/mystore/overview"
    const data = await sdk.client.fetch<OverviewResponse>(path)
    clearSandboxFlag()
    return { ...data, _source: "live" }
  },

  async getAnalytics(params: {
    storeId?: string
    range: AnalyticsRangeKey
    currency: string
  }): Promise<AnalyticsResponse> {
    const query = new URLSearchParams()
    if (params.storeId && params.storeId.trim()) {
      query.set("store_id", params.storeId.trim())
    }
    query.set("range", params.range)
    query.set("currency", params.currency.toUpperCase())
    const data = await sdk.client.fetch<AnalyticsResponse>(
      `/admin/mystore/analytics?${query.toString()}`
    )
    clearSandboxFlag()
    return data
  },

  async listProducts(options?: {
    salesChannelId?: string | null
    limit?: number
  }): Promise<{ products: ProductItem[]; source: "live" }> {
    const queryParams: Record<string, unknown> = {
      limit: options?.limit ?? 100,
      fields:
        "id,title,handle,description,status,thumbnail,weight,updated_at,metadata,collection_id,+collection.title,+type.value,+tags.value,+sales_channels.id,+sales_channels.name,+variants.id,+variants.sku,+variants.inventory_quantity,+variants.prices.amount,+variants.prices.currency_code",
    }
    if (options?.salesChannelId) {
      queryParams.sales_channel_id = [options.salesChannelId]
    }
    const res = await sdk.admin.product.list(queryParams)
    clearSandboxFlag()

    const items: ProductItem[] = asArray<RawRecord>(res.products).map((p) => {
      const variants = asArray<RawRecord>(p.variants)
      const firstVariant = variants[0]
      const prices = asArray<RawRecord>(firstVariant?.prices)
      const aoaPrice = prices.find(
        (pr) => String(pr.currency_code ?? "").toLowerCase() === "aoa"
      )
      const anyPrice = aoaPrice ?? prices[0]
      const metadata = (p.metadata ?? {}) as RawRecord
      const salesChannels = asArray<RawRecord>(p.sales_channels)
        .map((sc) => String(sc.name ?? "").trim())
        .filter(Boolean)
      const collection = (p.collection ?? null) as RawRecord | null
      const type = (p.type ?? null) as RawRecord | null
      const tags = asArray<RawRecord>(p.tags)
        .map((t) => String(t.value ?? "").trim())
        .filter(Boolean)

      return {
        id: String(p.id ?? ""),
        title: String(p.title ?? ""),
        handle: String(p.handle ?? ""),
        description: String(p.description ?? ""),
        status: (p.status as ProductItem["status"]) ?? "draft",
        thumbnail: typeof p.thumbnail === "string" ? p.thumbnail : null,
        vendor: typeof metadata.vendor === "string" ? metadata.vendor : "",
        product_type: typeof type?.value === "string" ? type.value : "",
        collection_id: typeof p.collection_id === "string" ? p.collection_id : null,
        collection_title:
          typeof collection?.title === "string" ? collection.title : null,
        tags,
        price_aoa: Number(anyPrice?.amount ?? 0),
        compare_at_aoa:
          typeof metadata.compare_at_aoa === "number"
            ? metadata.compare_at_aoa
            : null,
        cost_aoa:
          typeof metadata.cost_aoa === "number" ? metadata.cost_aoa : null,
        sku: typeof firstVariant?.sku === "string" ? firstVariant.sku : "",
        inventory_quantity: Number(firstVariant?.inventory_quantity ?? 0),
        weight_grams: typeof p.weight === "number" ? p.weight : 0,
        sales_channels: salesChannels,
        variants_count: variants.length,
        updated_at: String(p.updated_at ?? new Date().toISOString()),
      }
    })

    return { products: items, source: "live" }
  },

  async createProduct(
    input: Partial<ProductItem> & { sales_channel_ids?: string[] }
  ): Promise<ProductItem> {
    const metadata: Record<string, unknown> = {}
    if (input.vendor) metadata.vendor = input.vendor
    if (typeof input.compare_at_aoa === "number") {
      metadata.compare_at_aoa = input.compare_at_aoa
    }
    if (typeof input.cost_aoa === "number") {
      metadata.cost_aoa = input.cost_aoa
    }
    if (input.seo_title) metadata.seo_title = input.seo_title
    if (input.seo_description) metadata.seo_description = input.seo_description
    if (Array.isArray(input.video_urls) && input.video_urls.length > 0) {
      metadata.video_urls = input.video_urls
    }

    const galleryImages = Array.isArray(input.images)
      ? input.images.filter((url): url is string => Boolean(url && url.trim()))
      : []

    const body: Record<string, unknown> = {
      title: input.title,
      handle: input.handle || undefined,
      description: input.description || undefined,
      status: input.status || "draft",
      thumbnail: input.thumbnail || galleryImages[0] || undefined,
      images:
        galleryImages.length > 0
          ? galleryImages.map((url) => ({ url }))
          : undefined,
      weight:
        typeof input.weight_grams === "number" && input.weight_grams > 0
          ? input.weight_grams
          : undefined,
      metadata: Object.keys(metadata).length > 0 ? metadata : undefined,
      options: [{ title: "Padrão", values: ["Único"] }],
      variants: [
        {
          title: "Padrão",
          sku: input.sku || undefined,
          prices: [
            {
              currency_code: "aoa",
              amount: Math.max(0, Number(input.price_aoa ?? 0)),
            },
          ],
        },
      ],
    }

    if (input.sales_channel_ids && input.sales_channel_ids.length > 0) {
      body.sales_channels = input.sales_channel_ids.map((id) => ({ id }))
    }

    const created = await sdk.admin.product.create(
      body as unknown as Parameters<typeof sdk.admin.product.create>[0]
    )
    clearSandboxFlag()
    const p = created.product
    const firstVariant = p.variants?.[0]
    return {
      id: p.id,
      title: p.title,
      handle: p.handle ?? "",
      description: p.description ?? "",
      status: (p.status as ProductItem["status"]) ?? "draft",
      thumbnail: p.thumbnail ?? null,
      vendor: input.vendor || "",
      product_type: input.product_type || "",
      tags: input.tags ?? [],
      price_aoa: Number(input.price_aoa ?? 0),
      sku: firstVariant?.sku ?? input.sku ?? "",
      inventory_quantity: Number(input.inventory_quantity ?? 0),
      sales_channels: input.sales_channels ?? [],
      variants_count: p.variants?.length ?? 1,
      updated_at: String(p.updated_at ?? new Date().toISOString()),
    }
  },

  async listCollections(): Promise<CollectionItem[]> {
    const res = await sdk.admin.productCollection.list({
      limit: 50,
      fields: "id,title,handle,updated_at,+products.id",
    })
    clearSandboxFlag()
    return asArray<RawRecord>(res.collections).map((c) => ({
      id: String(c.id ?? ""),
      title: String(c.title ?? ""),
      handle: String(c.handle ?? ""),
      products_count: asArray(c.products).length,
      updated_at: String(c.updated_at ?? new Date().toISOString()),
    }))
  },

  async listInventory(): Promise<InventoryRow[]> {
    const res = await sdk.admin.inventoryItem.list({
      limit: 100,
      fields:
        "id,sku,title,stocked_quantity,reserved_quantity,updated_at,+location_levels.id,+location_levels.location_id,+location_levels.stocked_quantity,+location_levels.reserved_quantity,+location_levels.incoming_quantity,+location_levels.available_quantity,+location_levels.stock_locations.name",
    })
    clearSandboxFlag()

    const rows: InventoryRow[] = []
    for (const raw of asArray<RawRecord>(res.inventory_items)) {
      const levels = asArray<RawRecord>(raw.location_levels)
      if (levels.length > 0) {
        for (const lvl of levels) {
          const stockLoc = asArray<RawRecord>(lvl.stock_locations)[0]
          const stocked = Number(lvl.stocked_quantity ?? 0)
          const reserved = Number(lvl.reserved_quantity ?? 0)
          const incoming = Number(lvl.incoming_quantity ?? 0)
          const available =
            typeof lvl.available_quantity === "number"
              ? lvl.available_quantity
              : stocked - reserved

          rows.push({
            id: String(raw.id ?? ""),
            location_id:
              typeof lvl.location_id === "string" ? lvl.location_id : null,
            sku: String(raw.sku ?? ""),
            product_title: String(raw.title ?? "Item de stock"),
            variant_title: "Inventário",
            location_name:
              typeof stockLoc?.name === "string"
                ? stockLoc.name
                : String(lvl.location_id ?? "Sem localização"),
            committed: reserved,
            available,
            incoming,
            on_hand: stocked,
            updated_at: String(raw.updated_at ?? new Date().toISOString()),
          })
        }
      } else {
        const stocked = Number(raw.stocked_quantity ?? 0)
        const reserved = Number(raw.reserved_quantity ?? 0)
        rows.push({
          id: String(raw.id ?? ""),
          location_id: null,
          sku: String(raw.sku ?? ""),
          product_title: String(raw.title ?? "Item de stock"),
          variant_title: "Inventário",
          location_name: "Sem localização",
          committed: reserved,
          available: stocked - reserved,
          incoming: 0,
          on_hand: stocked,
          updated_at: String(raw.updated_at ?? new Date().toISOString()),
        })
      }
    }
    return rows
  },

  async updateInventoryOnHand(
    id: string,
    onHand: number,
    locationId?: string | null
  ): Promise<InventoryRow[]> {
    let targetLocationId = locationId ?? null
    if (!targetLocationId) {
      const levelsRes = await sdk.admin.inventoryItem.listLevels(id)
      const firstLevel = levelsRes.inventory_levels?.[0]
      targetLocationId = firstLevel?.location_id ?? null
    }
    if (!targetLocationId) {
      throw new Error(
        "Este item ainda não tem localização de stock configurada no armazém."
      )
    }
    await sdk.admin.inventoryItem.updateLevel(id, targetLocationId, {
      stocked_quantity: Math.max(0, Math.round(onHand)),
    })
    clearSandboxFlag()
    return this.listInventory()
  },

  async listOrders(options?: {
    salesChannelId?: string | null
    limit?: number
  }): Promise<{ orders: OverviewOrderRow[]; source: "live" }> {
    const queryParams: Record<string, unknown> = {
      limit: options?.limit ?? 100,
      fields:
        "id,display_id,email,currency_code,total,status,payment_status,fulfillment_status,sales_channel_id,created_at,+items.id,+shipping_address.first_name,+shipping_address.last_name,+shipping_address.phone,+shipping_address.city,+payment_collections.payments.provider_id",
    }
    if (options?.salesChannelId) {
      queryParams.sales_channel_id = [options.salesChannelId]
    }
    const res = await sdk.admin.order.list(queryParams)
    clearSandboxFlag()

    const orders: OverviewOrderRow[] = asArray<RawRecord>(res.orders).map((o) => {
      const addr = (o.shipping_address ?? {}) as RawRecord
      const customerName = [addr.first_name, addr.last_name]
        .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
        .join(" ")
      const paymentCollections = asArray<RawRecord>(o.payment_collections)
      const firstPayment = asArray<RawRecord>(paymentCollections[0]?.payments)[0]
      const providerId =
        typeof firstPayment?.provider_id === "string"
          ? firstPayment.provider_id
          : undefined

      return {
        id: String(o.id ?? ""),
        display_id: Number(o.display_id ?? 0),
        email: typeof o.email === "string" ? o.email : null,
        customer_name:
          customerName || (typeof o.email === "string" ? o.email : "Cliente"),
        currency_code: String(o.currency_code ?? "aoa"),
        total: Number(o.total ?? 0),
        status: String(o.status ?? "pending"),
        payment_status: String(o.payment_status ?? "awaiting"),
        fulfillment_status: String(o.fulfillment_status ?? "not_fulfilled"),
        payment_method: providerId,
        created_at: String(o.created_at ?? new Date().toISOString()),
        items_count: asArray(o.items).length,
        shipping_phone: typeof addr.phone === "string" ? addr.phone : null,
        shipping_city: typeof addr.city === "string" ? addr.city : null,
      }
    })
    return { orders, source: "live" }
  },

  async listDraftOrders(options?: {
    salesChannelId?: string | null
  }): Promise<{
    draftOrders: DraftOrderItem[]
    source: "live"
  }> {
    const query = new URLSearchParams({
      limit: "50",
      fields: "id,display_id,email,status,total,sales_channel_id,created_at,+customer.first_name,+customer.last_name,+items.id",
    })
    if (options?.salesChannelId) {
      query.append("sales_channel_id", options.salesChannelId)
    }
    const res = await sdk.client.fetch<{ draft_orders?: RawRecord[] }>(
      `/admin/draft-orders?${query.toString()}`
    )
    clearSandboxFlag()
    const draftOrders: DraftOrderItem[] = asArray<RawRecord>(res.draft_orders).map(
      (d) => {
        const customer = (d.customer ?? {}) as RawRecord
        const customerName = [customer.first_name, customer.last_name]
          .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
          .join(" ")
        return {
          id: String(d.id ?? ""),
          display_id: Number(d.display_id ?? 0),
          customer_name:
            customerName || (typeof d.email === "string" ? d.email : "Cliente"),
          customer_email: typeof d.email === "string" ? d.email : "",
          status: (d.status as DraftOrderItem["status"]) ?? "open",
          total_aoa: Number(d.total ?? 0),
          items_count: asArray(d.items).length,
          created_at: String(d.created_at ?? new Date().toISOString()),
        }
      }
    )
    return { draftOrders, source: "live" }
  },

  async createDraftOrder(input: {
    customer_name: string
    customer_email: string
    total_aoa: number
    items_count: number
    notes?: string
    sales_channel_id?: string | null
  }): Promise<DraftOrderItem> {
    const regionsRes = await sdk.admin.region.list({ limit: 5 })
    const region =
      regionsRes.regions?.find(
        (r) => String(r.currency_code ?? "").toLowerCase() === "aoa"
      ) ?? regionsRes.regions?.[0]
    if (!region?.id) {
      throw new Error(
        "Configure primeiro uma região comercial em Mercados antes de criar rascunhos."
      )
    }

    const quantity = Math.max(1, Math.round(input.items_count))
    const unitPrice = Math.max(0, Math.round(input.total_aoa / quantity))
    const nameParts = input.customer_name.trim().split(/\s+/)
    const firstName = nameParts[0] || input.customer_name.trim()
    const lastName = nameParts.slice(1).join(" ") || undefined

    const payload: Record<string, unknown> = {
      region_id: region.id,
      email: input.customer_email.trim(),
      sales_channel_id: input.sales_channel_id || undefined,
      shipping_address: {
        first_name: firstName,
        last_name: lastName,
      },
      items: [
        {
          title: input.notes?.trim() || "Pedido em rascunho",
          quantity,
          unit_price: unitPrice,
        },
      ],
      metadata: {
        origin: "draft_order",
      },
    }

    const created = await sdk.admin.draftOrder.create(
      payload as unknown as Parameters<typeof sdk.admin.draftOrder.create>[0]
    )
    clearSandboxFlag()
    const d = created.draft_order as unknown as RawRecord
    return {
      id: String(d.id ?? ""),
      display_id: Number(d.display_id ?? 0),
      customer_name: input.customer_name.trim(),
      customer_email: input.customer_email.trim(),
      status: "open",
      total_aoa: Number(d.total ?? input.total_aoa),
      items_count: quantity,
      created_at: String(d.created_at ?? new Date().toISOString()),
      notes: input.notes,
    }
  },

  async convertDraftToOrder(draftId: string): Promise<void> {
    await sdk.admin.draftOrder.convertToOrder(draftId)
    clearSandboxFlag()
  },

  async listCustomers(): Promise<{ customers: CustomerItem[]; source: "live" }> {
    const res = await sdk.admin.customer.list({
      limit: 50,
      fields:
        "id,first_name,last_name,email,phone,has_account,created_at,metadata,+addresses.city,+orders.id,+orders.total,+orders.status",
    })
    clearSandboxFlag()

    const customers: CustomerItem[] = asArray<RawRecord>(res.customers).map((c) => {
      const addresses = asArray<RawRecord>(c.addresses)
      const orders = asArray<RawRecord>(c.orders)
      const validOrders = orders.filter((o) => String(o.status ?? "") !== "canceled")
      const totalSpent = validOrders.reduce(
        (acc, o) => acc + Number(o.total ?? 0),
        0
      )
      const metadata = (c.metadata ?? {}) as RawRecord
      return {
        id: String(c.id ?? ""),
        first_name: String(c.first_name ?? ""),
        last_name: String(c.last_name ?? ""),
        email: String(c.email ?? ""),
        phone: typeof c.phone === "string" && c.phone.trim() ? c.phone : "—",
        city: typeof addresses[0]?.city === "string" ? addresses[0].city : "—",
        orders_count: orders.length,
        total_spent_aoa: Math.round(totalSpent),
        accepts_marketing: Boolean(metadata.accepts_marketing),
        has_account: Boolean(c.has_account),
        created_at: String(c.created_at ?? new Date().toISOString()),
      }
    })
    return { customers, source: "live" }
  },

  async listPromotions(): Promise<{
    promotions: PromotionItem[]
    source: "live"
  }> {
    const res = await sdk.admin.promotion.list({
      limit: 50,
      fields:
        "id,code,type,status,created_at,is_automatic,+application_method.type,+application_method.target_type,+application_method.value,+campaign.ends_at,+campaign.budget.used,+campaign.budget.limit",
    })
    clearSandboxFlag()

    const promotions: PromotionItem[] = asArray<RawRecord>(res.promotions).map((p) => {
      const method = (p.application_method ?? {}) as RawRecord
      const campaign = (p.campaign ?? {}) as RawRecord
      const budget = (campaign.budget ?? {}) as RawRecord
      const targetType = String(method.target_type ?? "order")
      const promoType: PromotionItem["type"] =
        targetType === "shipping_methods"
          ? "free_shipping"
          : targetType === "items"
            ? "amount_off_products"
            : p.type === "buyget"
              ? "buy_x_get_y"
              : "amount_off_order"

      return {
        id: String(p.id ?? ""),
        code: String(p.code ?? ""),
        title: String(p.code ?? "Promoção"),
        type: promoType,
        value_type:
          method.type === "percentage" ? "percentage" : "fixed",
        value: Number(method.value ?? 0),
        status:
          p.status === "draft" || p.status === "inactive"
            ? "draft"
            : "active",
        usage_count: Number(budget.used ?? 0),
        usage_limit:
          typeof budget.limit === "number" ? budget.limit : null,
        starts_at: String(p.created_at ?? new Date().toISOString()),
        ends_at:
          typeof campaign.ends_at === "string" ? campaign.ends_at : null,
      }
    })
    return { promotions, source: "live" }
  },

  async createPromotion(
    input: Omit<PromotionItem, "id" | "usage_count">
  ): Promise<PromotionItem> {
    const res = await sdk.admin.promotion.create({
      code: input.code.toUpperCase(),
      type: "standard",
      status: input.status === "active" ? "active" : "draft",
      application_method: {
        type: input.value_type,
        target_type:
          input.type === "free_shipping"
            ? "shipping_methods"
            : input.type === "amount_off_products"
              ? "items"
              : "order",
        allocation: "across",
        value: input.value,
        currency_code: input.value_type === "fixed" ? "aoa" : undefined,
      },
    } as Parameters<typeof sdk.admin.promotion.create>[0])
    clearSandboxFlag()
    const created = res.promotion
    return {
      ...input,
      id: created.id,
      code: created.code ?? input.code.toUpperCase(),
      usage_count: 0,
    }
  },

  async getMarketsData(): Promise<{
    regions: MarketRegionItem[]
    salesChannels: SalesChannelItem[]
    priceLists: PriceListItem[]
    source: "live"
  }> {
    const [regRes, scRes, plRes] = await Promise.all([
      sdk.admin.region.list({
        limit: 50,
        fields: "id,name,currency_code,automatic_taxes,+countries.iso_2,+payment_providers.id",
      }),
      sdk.admin.salesChannel.list({
        limit: 50,
        fields: "id,name,description,is_disabled",
      }),
      sdk.admin.priceList.list({
        limit: 50,
        fields: "id,title,description,type,status,starts_at,+prices.currency_code",
      }),
    ])
    clearSandboxFlag()

    return {
      regions: asArray<RawRecord>(regRes.regions).map((r): MarketRegionItem => ({
        id: String(r.id ?? ""),
        name: String(r.name ?? ""),
        currency_code: String(r.currency_code ?? "aoa").toUpperCase(),
        countries: asArray<RawRecord>(r.countries)
          .map((c) => String(c.iso_2 ?? "").toUpperCase())
          .filter(Boolean),
        tax_rate: 0,
        automatic_taxes: Boolean(r.automatic_taxes),
        payment_providers: asArray<RawRecord>(r.payment_providers)
          .map((p) => String(p.id ?? ""))
          .filter(Boolean),
        status: "active",
      })),
      salesChannels: asArray<RawRecord>(scRes.sales_channels).map(
        (sc): SalesChannelItem => ({
          id: String(sc.id ?? ""),
          name: String(sc.name ?? ""),
          description: String(sc.description ?? ""),
          is_disabled: Boolean(sc.is_disabled),
          products_count: asArray(sc.products).length,
        })
      ),
      priceLists: asArray<RawRecord>(plRes.price_lists).map((pl): PriceListItem => {
        const prices = asArray<RawRecord>(pl.prices)
        const firstCurrency = String(prices[0]?.currency_code ?? "AOA").toUpperCase()
        return {
          id: String(pl.id ?? ""),
          title: String(pl.title ?? ""),
          description: String(pl.description ?? ""),
          type: pl.type === "override" ? "override" : "sale",
          status: pl.status === "draft" ? "draft" : "active",
          currency_code: firstCurrency,
          prices_count: prices.length,
          starts_at: typeof pl.starts_at === "string" ? pl.starts_at : null,
        }
      }),
      source: "live",
    }
  },

  async createMarketRegion(
    input: Omit<MarketRegionItem, "id">
  ): Promise<MarketRegionItem> {
    const res = await sdk.admin.region.create({
      name: input.name,
      currency_code: input.currency_code.toLowerCase(),
      countries: input.countries.map((c) => c.toLowerCase()),
      automatic_taxes: input.automatic_taxes,
    })
    clearSandboxFlag()
    const r = res.region
    return {
      id: r.id,
      name: r.name,
      currency_code: String(r.currency_code ?? input.currency_code).toUpperCase(),
      countries: (r.countries ?? []).map((c) => String(c.iso_2 ?? "").toUpperCase()),
      tax_rate: input.tax_rate,
      automatic_taxes: Boolean(r.automatic_taxes),
      payment_providers: input.payment_providers,
      status: "active",
    }
  },

  async getIntegrationsHealth(): Promise<{
    health: IntegrationsHealthResponse
    source: "live"
  }> {
    const data = await sdk.client.fetch<IntegrationsHealthResponse>(
      "/admin/mystore/health"
    )
    clearSandboxFlag()
    return { health: data, source: "live" }
  },
}
