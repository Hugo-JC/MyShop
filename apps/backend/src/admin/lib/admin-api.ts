import { sdk } from "./client"
import {
  loadSandboxData,
  markSandboxFallbackActive,
  saveSandboxData,
} from "./sandbox-store"
import type {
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
  SandboxDataset,
} from "./types"

async function callWithFallback<T>(
  liveCall: () => Promise<T>,
  sandboxCall: (db: SandboxDataset) => T | Promise<T>
): Promise<{ data: T; source: "live" | "sandbox" }> {
  try {
    const data = await liveCall()
    markSandboxFallbackActive(false)
    return { data, source: "live" }
  } catch {
    const db = loadSandboxData()
    const data = await sandboxCall(db)
    markSandboxFallbackActive(true)
    return { data, source: "sandbox" }
  }
}

export const adminApi = {
  async getOverview(): Promise<OverviewResponse & { _source: "live" | "sandbox" }> {
    const { data, source } = await callWithFallback(
      () => sdk.client.fetch<OverviewResponse>("/admin/mystore/overview"),
      (db) => {
        const activeStores = db.stores.filter((s) => s.status === "active")
        const publishedStores = db.stores.filter(
          (s) => (s.installation?.published_revision ?? 0) > 0
        )
        const grossRevenue = db.orders
          .filter((o) => o.status !== "canceled")
          .reduce((acc, item) => acc + item.total, 0)

        return {
          metrics: {
            stores_total: db.stores.length,
            stores_active: activeStores.length,
            stores_published: publishedStores.length,
            orders_total: db.orders.length,
            gross_revenue_aoa: grossRevenue,
            products_total: db.products.length,
          },
          stores: db.stores.map((s) => ({
            id: s.id,
            name: s.name,
            slug: s.slug,
            status: s.status,
            primary_domain: s.primary_domain,
            default_country_code: s.default_country_code ?? "ao",
            theme_id: s.installation?.theme_id ?? null,
            theme_version: s.installation?.theme_version ?? null,
            published_revision: s.installation?.published_revision ?? 0,
          })),
          recent_orders: db.orders,
          recent_publications: db.stores.flatMap((s) =>
            s.publications.map((p) => ({ ...p, store_id: s.id }))
          ),
          storage: {
            provider: "sandbox_local",
            configured: true,
            bucket: "myshop-sandbox-media",
          },
          checklist: [
            {
              id: "store-active",
              label: "Loja multi-tenant ativa",
              done: activeStores.length > 0,
              detail: `${activeStores.length} loja(s) online em AOA.`,
              href: "/settings/stores",
            },
            {
              id: "catalog-ready",
              label: "Produtos publicados no catálogo",
              done: db.products.some((p) => p.status === "published"),
              detail: `${db.products.filter((p) => p.status === "published").length} produto(s) ativos em Kwanza.`,
              href: "/products",
            },
            {
              id: "theme-published",
              label: "Tema publicado na montra",
              done: publishedStores.length > 0,
              detail:
                publishedStores.length > 0
                  ? `${publishedStores.length} montra(s) com revisão publicada.`
                  : "Publique um tema oficial em Loja virtual.",
              href: "/themes?tab=catalog",
            },
            {
              id: "appypay",
              label: "Pagamentos AppyPay (Multicaixa)",
              done: true,
              detail: "Modo Sandbox ativo para Multicaixa Express e Referência.",
              href: "/settings/payments",
            },
            {
              id: "whatsapp",
              label: "Notificações WhatsApp Business",
              done: false,
              detail: "Configure token WhatsApp Cloud para disparos automáticos.",
              href: "/settings/integrations",
            },
          ],
        }
      }
    )
    return { ...data, _source: source }
  },

  async listProducts(): Promise<{ products: ProductItem[]; source: "live" | "sandbox" }> {
    const { data, source } = await callWithFallback(
      async () => {
        const res = await sdk.admin.product.list({ limit: 50 })
        const items: ProductItem[] = (res.products ?? []).map((p: any) => {
          const firstVariant = p.variants?.[0]
          const aoaPrice = firstVariant?.prices?.find(
            (pr: any) => pr.currency_code?.toLowerCase() === "aoa"
          )
          const anyPrice = aoaPrice ?? firstVariant?.prices?.[0]
          return {
            id: p.id,
            title: p.title,
            handle: p.handle ?? "",
            description: p.description ?? "",
            status: p.status ?? "draft",
            thumbnail: p.thumbnail ?? null,
            vendor: p.metadata?.vendor ?? "MyShop",
            product_type: p.type?.value ?? "Geral",
            collection_id: p.collection_id ?? null,
            collection_title: p.collection?.title ?? null,
            tags: (p.tags ?? []).map((t: any) => t.value),
            price_aoa: Number(anyPrice?.amount ?? 0),
            compare_at_aoa: null,
            cost_aoa: null,
            sku: firstVariant?.sku ?? p.id.slice(-6).toUpperCase(),
            inventory_quantity: Number(firstVariant?.inventory_quantity ?? 0),
            weight_grams: p.weight ?? 0,
            sales_channels: ["Loja Virtual"],
            variants_count: p.variants?.length ?? 1,
            updated_at: p.updated_at ?? new Date().toISOString(),
          }
        })
        return items
      },
      (db) => db.products
    )
    return { products: data, source }
  },

  async createProduct(input: Partial<ProductItem>): Promise<ProductItem> {
    const { data } = await callWithFallback(
      async () => {
        const created = await sdk.admin.product.create({
          title: input.title || "Novo produto",
          handle: input.handle || undefined,
          description: input.description || undefined,
          status: input.status || "draft",
          options: [{ title: "Padrão", values: ["Único"] }],
          variants: [
            {
              title: "Padrão",
              sku: input.sku || undefined,
              prices: [
                {
                  currency_code: "aoa",
                  amount: Number(input.price_aoa ?? 0),
                },
              ],
            },
          ],
        } as any)
        const p = (created as any).product
        return {
          id: p.id,
          title: p.title,
          handle: p.handle ?? "",
          description: p.description ?? "",
          status: p.status ?? "draft",
          thumbnail: p.thumbnail ?? null,
          vendor: input.vendor || "MyShop",
          product_type: input.product_type || "Geral",
          tags: input.tags ?? [],
          price_aoa: Number(input.price_aoa ?? 0),
          sku: input.sku || "SKU-001",
          inventory_quantity: Number(input.inventory_quantity ?? 0),
          sales_channels: input.sales_channels ?? ["Loja Virtual"],
          variants_count: 1,
          updated_at: new Date().toISOString(),
        } satisfies ProductItem
      },
      (db) => {
        const created: ProductItem = {
          id: `prod_${Date.now()}`,
          title: input.title || "Novo produto",
          handle:
            input.handle ||
            (input.title || "novo-produto")
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, "-"),
          description: input.description || "",
          status: input.status || "published",
          thumbnail: input.thumbnail ?? null,
          vendor: input.vendor || "Atelier Luanda",
          product_type: input.product_type || "Geral",
          collection_id: input.collection_id ?? null,
          collection_title: input.collection_title ?? null,
          tags: input.tags ?? [],
          price_aoa: Number(input.price_aoa ?? 0),
          compare_at_aoa: input.compare_at_aoa ?? null,
          cost_aoa: input.cost_aoa ?? null,
          sku: input.sku || `SKU-${Math.floor(100 + Math.random() * 899)}`,
          inventory_quantity: Number(input.inventory_quantity ?? 10),
          weight_grams: input.weight_grams ?? 300,
          sales_channels: input.sales_channels ?? ["Loja Virtual"],
          seo_title: input.seo_title,
          seo_description: input.seo_description,
          variants_count: 1,
          updated_at: new Date().toISOString(),
        }
        db.products = [created, ...db.products]
        saveSandboxData(db)
        return created
      }
    )
    return data
  },

  async listCollections(): Promise<CollectionItem[]> {
    const { data } = await callWithFallback(
      async () => {
        const res = await sdk.admin.productCollection.list({ limit: 50 })
        return (res.collections ?? []).map((c: any) => ({
          id: c.id,
          title: c.title,
          handle: c.handle,
          products_count: c.products?.length ?? 0,
          updated_at: c.updated_at ?? new Date().toISOString(),
        }))
      },
      (db) => db.collections
    )
    return data
  },

  async listInventory(): Promise<InventoryRow[]> {
    const { data } = await callWithFallback(
      async () => {
        const res = await sdk.admin.inventoryItem.list({ limit: 50 })
        return (res.inventory_items ?? []).map((item: any) => ({
          id: item.id,
          sku: item.sku ?? item.id.slice(-6).toUpperCase(),
          product_title: item.title ?? "Item de stock",
          variant_title: "Padrão",
          location_name: "Armazém Principal",
          committed: Number(item.reserved_quantity ?? 0),
          available: Number(item.stocked_quantity ?? 0) - Number(item.reserved_quantity ?? 0),
          incoming: 0,
          on_hand: Number(item.stocked_quantity ?? 0),
          updated_at: item.updated_at ?? new Date().toISOString(),
        }))
      },
      (db) => db.inventory
    )
    return data
  },

  async updateInventoryOnHand(id: string, onHand: number): Promise<InventoryRow[]> {
    const db = loadSandboxData()
    db.inventory = db.inventory.map((row) =>
      row.id === id
        ? {
            ...row,
            on_hand: Math.max(0, onHand),
            available: Math.max(0, onHand - row.committed),
            updated_at: new Date().toISOString(),
          }
        : row
    )
    saveSandboxData(db)
    return db.inventory
  },

  async listOrders() {
    const { data, source } = await callWithFallback<OverviewOrderRow[]>(
      async () => {
        const res = await sdk.admin.order.list({ limit: 50 })
        return (res.orders ?? []).map((o: any) => ({
          id: o.id,
          display_id: o.display_id ?? 1000,
          email: o.email ?? null,
          customer_name:
            [o.shipping_address?.first_name, o.shipping_address?.last_name]
              .filter(Boolean)
              .join(" ") || o.email || "Cliente MyShop",
          currency_code: o.currency_code ?? "aoa",
          total: Number(o.total ?? 0),
          status: o.status ?? "pending",
          payment_status: o.payment_status ?? "awaiting",
          fulfillment_status: o.fulfillment_status ?? "not_fulfilled",
          payment_method: "Multicaixa / AppyPay",
          created_at: o.created_at ?? new Date().toISOString(),
          items_count: o.items?.length ?? 1,
          shipping_phone: o.shipping_address?.phone ?? null,
          shipping_city: o.shipping_address?.city ?? null,
        }))
      },
      (db) => db.orders
    )
    return { orders: data, source }
  },

  async listDraftOrders(): Promise<{
    draftOrders: DraftOrderItem[]
    source: "live" | "sandbox"
  }> {
    const { data, source } = await callWithFallback(
      async () => {
        const res = await sdk.client.fetch<{ draft_orders?: any[] }>(
          "/admin/draft-orders"
        )
        return (res.draft_orders ?? []).map((d) => ({
          id: d.id,
          display_id: d.display_id ?? 200,
          customer_name: d.customer?.first_name || d.email || "Cliente",
          customer_email: d.email || "sem-email@myshop.ao",
          status: d.status ?? "open",
          total_aoa: Number(d.total ?? 0),
          items_count: d.items?.length ?? 0,
          created_at: d.created_at ?? new Date().toISOString(),
        }))
      },
      (db) => db.draftOrders
    )
    return { draftOrders: data, source }
  },

  async createDraftOrder(input: {
    customer_name: string
    customer_email: string
    total_aoa: number
    items_count: number
    notes?: string
  }): Promise<DraftOrderItem> {
    const db = loadSandboxData()
    const created: DraftOrderItem = {
      id: `dorder_${Date.now()}`,
      display_id: 205 + db.draftOrders.length,
      customer_name: input.customer_name,
      customer_email: input.customer_email,
      status: "open",
      total_aoa: Math.max(0, input.total_aoa),
      items_count: Math.max(1, input.items_count),
      created_at: new Date().toISOString(),
      notes: input.notes,
    }
    db.draftOrders = [created, ...db.draftOrders]
    saveSandboxData(db)
    return created
  },

  async convertDraftToOrder(draftId: string): Promise<void> {
    const db = loadSandboxData()
    const target = db.draftOrders.find((d) => d.id === draftId)
    if (!target) return
    db.draftOrders = db.draftOrders.map((d) =>
      d.id === draftId ? { ...d, status: "completed" } : d
    )
    db.orders = [
      {
        id: `order_${Date.now()}`,
        display_id: 1049 + db.orders.length,
        email: target.customer_email,
        customer_name: target.customer_name,
        currency_code: "aoa",
        total: target.total_aoa,
        status: "pending",
        payment_status: "awaiting",
        fulfillment_status: "not_fulfilled",
        payment_method: "Rascunho convertido",
        created_at: new Date().toISOString(),
        items_count: target.items_count,
        shipping_city: "Luanda",
      },
      ...db.orders,
    ]
    saveSandboxData(db)
  },

  async listCustomers(): Promise<{ customers: CustomerItem[]; source: "live" | "sandbox" }> {
    const { data, source } = await callWithFallback(
      async () => {
        const res = await sdk.admin.customer.list({ limit: 50 })
        return (res.customers ?? []).map((c: any) => ({
          id: c.id,
          first_name: c.first_name ?? "",
          last_name: c.last_name ?? "",
          email: c.email,
          phone: c.phone ?? "—",
          city: c.addresses?.[0]?.city ?? "Luanda",
          orders_count: c.orders?.length ?? 0,
          total_spent_aoa: 0,
          accepts_marketing: false,
          has_account: Boolean(c.has_account),
          created_at: c.created_at ?? new Date().toISOString(),
        }))
      },
      (db) => db.customers
    )
    return { customers: data, source }
  },

  async listPromotions(): Promise<{
    promotions: PromotionItem[]
    source: "live" | "sandbox"
  }> {
    const { data, source } = await callWithFallback<PromotionItem[]>(
      async () => {
        const res = await sdk.admin.promotion.list({ limit: 50 })
        return (res.promotions ?? []).map((p: any): PromotionItem => ({
          id: p.id,
          code: p.code ?? "PROMO",
          title: p.code ?? "Promoção",
          type: "amount_off_order",
          value_type:
            p.application_method?.type === "percentage" ? "percentage" : "fixed",
          value: Number(p.application_method?.value ?? 0),
          status:
            p.status === "draft" || p.status === "expired"
              ? p.status
              : "active",
          usage_count: 0,
          usage_limit: null,
          starts_at: p.created_at ?? new Date().toISOString(),
          ends_at: null,
        }))
      },
      (db) => db.promotions
    )
    return { promotions: data, source }
  },

  async createPromotion(input: Omit<PromotionItem, "id" | "usage_count">): Promise<PromotionItem> {
    const { data } = await callWithFallback(
      async () => {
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
        } as any)
        const created = (res as any).promotion
        return {
          ...input,
          id: created?.id ?? `promo_${Date.now()}`,
          usage_count: 0,
        }
      },
      (db) => {
        const created: PromotionItem = {
          ...input,
          id: `promo_${Date.now()}`,
          code: input.code.toUpperCase(),
          usage_count: 0,
        }
        db.promotions = [created, ...db.promotions]
        saveSandboxData(db)
        return created
      }
    )
    return data
  },

  async getMarketsData(): Promise<{
    regions: MarketRegionItem[]
    salesChannels: SalesChannelItem[]
    priceLists: PriceListItem[]
    source: "live" | "sandbox"
  }> {
    const { data, source } = await callWithFallback<{
      regions: MarketRegionItem[]
      salesChannels: SalesChannelItem[]
      priceLists: PriceListItem[]
    }>(
      async () => {
        const [regRes, scRes, plRes] = await Promise.all([
          sdk.admin.region.list({ limit: 20 }),
          sdk.admin.salesChannel.list({ limit: 20 }),
          sdk.admin.priceList.list({ limit: 20 }),
        ])
        return {
          regions: (regRes.regions ?? []).map((r: any): MarketRegionItem => ({
            id: r.id,
            name: r.name,
            currency_code: (r.currency_code ?? "aoa").toUpperCase(),
            countries: (r.countries ?? []).map((c: any) =>
              String(c.iso_2 ?? "").toUpperCase()
            ),
            tax_rate: Number(r.tax_rate ?? 14),
            automatic_taxes: Boolean(r.automatic_taxes),
            payment_providers: (r.payment_providers ?? []).map(
              (p: any) => p.id ?? "AppyPay"
            ),
            status: "active",
          })),
          salesChannels: (scRes.sales_channels ?? []).map(
            (sc: any): SalesChannelItem => ({
              id: sc.id,
              name: sc.name,
              description: sc.description ?? "Canal de vendas ativo",
              is_disabled: Boolean(sc.is_disabled),
              products_count: sc.products?.length ?? 0,
            })
          ),
          priceLists: (plRes.price_lists ?? []).map((pl: any): PriceListItem => ({
            id: pl.id,
            title: pl.title,
            description: pl.description ?? "",
            type: pl.type === "override" ? "override" : "sale",
            status: pl.status === "draft" ? "draft" : "active",
            currency_code: "AOA",
            prices_count: pl.prices?.length ?? 0,
            starts_at: pl.starts_at ?? null,
          })),
        }
      },
      (db) => ({
        regions: db.regions,
        salesChannels: db.salesChannels,
        priceLists: db.priceLists,
      })
    )
    return { ...data, source }
  },

  async createMarketRegion(input: Omit<MarketRegionItem, "id">): Promise<MarketRegionItem> {
    const db = loadSandboxData()
    const created: MarketRegionItem = {
      ...input,
      id: `reg_${Date.now()}`,
    }
    db.regions = [created, ...db.regions]
    saveSandboxData(db)
    return created
  },

  async getIntegrationsHealth(): Promise<{
    health: IntegrationsHealthResponse
    source: "live" | "sandbox"
  }> {
    const { data, source } = await callWithFallback<IntegrationsHealthResponse>(
      () => sdk.client.fetch<IntegrationsHealthResponse>("/admin/mystore/health"),
      () => ({
        cache: {
          provider: "memory" as const,
          memoryEntries: 24,
          hits: 142,
          misses: 12,
          hitRate: 92.2,
        },
        rate_limit: {
          backend: "memory" as const,
          activeBuckets: 6,
          totalRequestsTracked: 480,
        },
        queue: {
          driver: "in-process" as const,
          queues: [
            { name: "notifications", waiting: 0, active: 0, completed: 19, failed: 0 },
            { name: "catalog-search", waiting: 0, active: 0, completed: 4, failed: 0 },
          ],
        },
        integrations: {
          checkedAt: new Date().toISOString(),
          items: [
            {
              id: "appypay",
              name: "AppyPay Angola (GPO & Referência)",
              category: "payment",
              configured: false,
              mode: "sandbox",
              summary:
                "Simulação ativa de Multicaixa Express e Referência por Entidade em AOA.",
              requiredEnvVars: [
                "APPYPAY_CLIENT_ID",
                "APPYPAY_CLIENT_SECRET",
                "APPYPAY_ENTITY",
              ],
            },
            {
              id: "whatsapp",
              name: "WhatsApp Business Cloud API",
              category: "notification",
              configured: false,
              mode: "fallback",
              summary:
                "Envio de confirmações e referências Multicaixa para clientes.",
              requiredEnvVars: [
                "WHATSAPP_ACCESS_TOKEN",
                "WHATSAPP_PHONE_NUMBER_ID",
              ],
            },
            {
              id: "resend",
              name: "Resend Transactional E-mail",
              category: "notification",
              configured: false,
              mode: "fallback",
              summary: "Recibos de encomenda e notificações por e-mail.",
              requiredEnvVars: ["RESEND_API_KEY", "RESEND_FROM_EMAIL"],
            },
            {
              id: "s3_storage",
              name: "Backblaze B2 / S3 Media Storage",
              category: "storage",
              configured: false,
              mode: "fallback",
              summary: "Armazenamento de imagens de produtos e temas.",
              requiredEnvVars: ["B2_BUCKET", "B2_KEY_ID", "B2_APPLICATION_KEY"],
            },
            {
              id: "meilisearch",
              name: "Meilisearch (Pesquisa AOA)",
              category: "search",
              configured: false,
              mode: "fallback",
              summary: "Indexação de produtos com preços mínimos em Kwanza.",
              requiredEnvVars: ["MEILISEARCH_HOST", "MEILISEARCH_API_KEY"],
            },
            {
              id: "redis_infra",
              name: "Redis / BullMQ Infrastructure",
              category: "infrastructure",
              configured: false,
              mode: "fallback",
              summary: "Event bus, workflow locking e filas assíncronas.",
              requiredEnvVars: ["REDIS_URL", "REDIS_SUPPORTS_LUA"],
            },
          ],
        },
      })
    )
    return { health: data, source }
  },
}
