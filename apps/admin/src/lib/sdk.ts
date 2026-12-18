import Medusa from "@medusajs/js-sdk"
import {
  computeMystoreOverview,
  loadSandboxState,
  saveSandboxState,
  type SandboxState,
} from "./medusa-sandbox"
import type {
  AdminCategory,
  AdminCollection,
  AdminCustomer,
  AdminDraftOrder,
  AdminInventoryItem,
  AdminOrder,
  AdminPriceList,
  AdminProduct,
  AdminPromotion,
  AdminRegion,
  AdminSalesChannel,
  AdminStockLocation,
  AdminUser,
  IntegrationStatusItem,
  MyshopStore,
  MystoreOverview,
} from "./types"

const BACKEND_URL =
  import.meta.env.VITE_MEDUSA_BACKEND_URL?.trim() || "http://localhost:9000"

const MODE_KEY = "myshop_admin_connection_mode"
const TOKEN_KEY = "medusa_auth_token"

export type ConnectionMode = "live" | "sandbox"

export const medusaSdk = new Medusa({
  baseUrl: BACKEND_URL,
  auth: {
    type: "jwt",
    jwtTokenStorageKey: TOKEN_KEY,
    jwtTokenStorageMethod: "local",
  },
})

export function getConnectionMode(): ConnectionMode {
  try {
    const val = localStorage.getItem(MODE_KEY)
    return val === "sandbox" ? "sandbox" : "live"
  } catch {
    return "live"
  }
}

export function setConnectionMode(mode: ConnectionMode): void {
  try {
    localStorage.setItem(MODE_KEY, mode)
  } catch {}
}

function isNetworkFailure(error: unknown): boolean {
  if (!error || typeof error !== "object") return false
  const err = error as { status?: number; message?: string; name?: string }
  if (err.status !== undefined) return false
  return (
    error instanceof TypeError ||
    err.name === "TypeError" ||
    Boolean(err.message?.toLowerCase().includes("fetch")) ||
    Boolean(err.message?.toLowerCase().includes("network"))
  )
}

function getAuthHeaders(): Record<string, string> {
  try {
    const token = localStorage.getItem(TOKEN_KEY)
    return token ? { Authorization: `Bearer ${token}` } : {}
  } catch {
    return {}
  }
}

async function liveFetch<T>(
  path: string,
  options?: RequestInit
): Promise<T> {
  const response = await fetch(`${BACKEND_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeaders(),
      ...(options?.headers ?? {}),
    },
  })

  if (!response.ok) {
    const text = await response.text().catch(() => "")
    let message = `Erro HTTP ${response.status}`
    try {
      const parsed = JSON.parse(text) as { message?: string }
      if (parsed?.message) message = parsed.message
    } catch {}
    const err = new Error(message) as Error & { status: number }
    err.status = response.status
    throw err
  }

  if (response.status === 204) {
    return {} as T
  }

  return (await response.json()) as T
}

function withSandboxUpdate<R>(updater: (state: SandboxState) => R): R {
  const state = loadSandboxState()
  const result = updater(state)
  saveSandboxState(state)
  return result
}

async function callWithFallback<T>(
  liveCall: () => Promise<T>,
  sandboxCall: () => T
): Promise<T> {
  if (getConnectionMode() === "sandbox") {
    return sandboxCall()
  }
  try {
    return await liveCall()
  } catch (error) {
    if (isNetworkFailure(error)) {
      setConnectionMode("sandbox")
      return sandboxCall()
    }
    throw error
  }
}

export const adminApi = {
  backendUrl: BACKEND_URL,

  async login(
    email: string,
    password: string
  ): Promise<{ user: AdminUser; mode: ConnectionMode }> {
    try {
      const token = await medusaSdk.auth.login("user", "emailpass", {
        email,
        password,
      })
      if (typeof token === "string") {
        localStorage.setItem(TOKEN_KEY, token)
      }
      setConnectionMode("live")
      const me = await liveFetch<{ user: AdminUser }>("/admin/users/me")
      return { user: me.user, mode: "live" }
    } catch (error) {
      if (isNetworkFailure(error)) {
        setConnectionMode("sandbox")
        const state = loadSandboxState()
        const loggedUser: AdminUser = {
          ...state.user,
          email: email || state.user.email,
        }
        withSandboxUpdate((s) => {
          s.user = loggedUser
        })
        return { user: loggedUser, mode: "sandbox" }
      }
      throw error
    }
  },

  enterSandbox(): AdminUser {
    setConnectionMode("sandbox")
    return loadSandboxState().user
  },

  async getSessionUser(): Promise<AdminUser | null> {
    if (getConnectionMode() === "sandbox") {
      return loadSandboxState().user
    }
    const token = localStorage.getItem(TOKEN_KEY)
    if (!token) return null
    try {
      const data = await liveFetch<{ user: AdminUser }>("/admin/users/me")
      return data.user
    } catch (error) {
      if (isNetworkFailure(error)) {
        setConnectionMode("sandbox")
        return loadSandboxState().user
      }
      localStorage.removeItem(TOKEN_KEY)
      return null
    }
  },

  async logout(): Promise<void> {
    try {
      if (getConnectionMode() === "live") {
        await medusaSdk.auth.logout()
      }
    } catch {}
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(MODE_KEY)
  },

  // Overview
  getOverview(): Promise<MystoreOverview> {
    return callWithFallback(
      () => liveFetch<MystoreOverview>("/admin/mystore/overview"),
      () => computeMystoreOverview(loadSandboxState())
    )
  },

  // Products
  listProducts(): Promise<AdminProduct[]> {
    return callWithFallback(
      async () => {
        const res = await liveFetch<{ products: AdminProduct[] }>(
          "/admin/products?limit=100"
        )
        return res.products ?? []
      },
      () => loadSandboxState().products
    )
  },

  getProduct(id: string): Promise<AdminProduct | null> {
    return callWithFallback(
      async () => {
        const res = await liveFetch<{ product: AdminProduct }>(
          `/admin/products/${id}`
        )
        return res.product ?? null
      },
      () => loadSandboxState().products.find((p) => p.id === id) ?? null
    )
  },

  createProduct(
    payload: Omit<AdminProduct, "id" | "created_at" | "updated_at">
  ): Promise<AdminProduct> {
    return callWithFallback(
      async () => {
        const res = await liveFetch<{ product: AdminProduct }>(
          "/admin/products",
          {
            method: "POST",
            body: JSON.stringify({
              title: payload.title,
              handle: payload.handle,
              description: payload.description,
              status: payload.status,
              collection_id: payload.collection_id || undefined,
              options: payload.options.map((o) => ({
                title: o.title,
                values: o.values.map((v) => v.value),
              })),
              variants: payload.variants.map((v) => ({
                title: v.title,
                sku: v.sku || undefined,
                manage_inventory: v.manage_inventory ?? true,
                allow_backorder: v.allow_backorder ?? false,
                prices: v.prices.map((p) => ({
                  currency_code: p.currency_code,
                  amount: p.amount,
                })),
              })),
            }),
          }
        )
        return res.product
      },
      () =>
        withSandboxUpdate((s) => {
          const now = new Date().toISOString()
          const id = `prod_${Date.now().toString(36)}`
          const created: AdminProduct = {
            ...payload,
            id,
            created_at: now,
            updated_at: now,
          }
          s.products.unshift(created)
          // Also create inventory items for variants
          for (const variant of created.variants) {
            if (variant.sku) {
              s.inventoryItems.unshift({
                id: `iitem_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
                sku: variant.sku,
                title: `${created.title} (${variant.title})`,
                requires_shipping: true,
                stocked_quantity: variant.inventory_quantity ?? 0,
                reserved_quantity: 0,
                location_levels: [
                  {
                    id: `ilev_${Date.now().toString(36)}`,
                    location_id: s.stockLocations[0]?.id || "sloc_luanda",
                    location_name:
                      s.stockLocations[0]?.name || "Armazém Luanda",
                    stocked_quantity: variant.inventory_quantity ?? 0,
                    reserved_quantity: 0,
                    available_quantity: variant.inventory_quantity ?? 0,
                  },
                ],
              })
            }
          }
          return created
        })
    )
  },

  updateProduct(
    id: string,
    patch: Partial<AdminProduct>
  ): Promise<AdminProduct> {
    return callWithFallback(
      async () => {
        const res = await liveFetch<{ product: AdminProduct }>(
          `/admin/products/${id}`,
          {
            method: "POST",
            body: JSON.stringify(patch),
          }
        )
        return res.product
      },
      () =>
        withSandboxUpdate((s) => {
          const idx = s.products.findIndex((p) => p.id === id)
          if (idx === -1) throw new Error("Produto não encontrado")
          s.products[idx] = {
            ...s.products[idx],
            ...patch,
            updated_at: new Date().toISOString(),
          }
          return s.products[idx]
        })
    )
  },

  deleteProduct(id: string): Promise<void> {
    return callWithFallback(
      async () => {
        await liveFetch(`/admin/products/${id}`, { method: "DELETE" })
      },
      () =>
        withSandboxUpdate((s) => {
          s.products = s.products.filter((p) => p.id !== id)
        })
    )
  },

  // Collections & Categories
  listCollections(): Promise<AdminCollection[]> {
    return callWithFallback(
      async () => {
        const res = await liveFetch<{ collections: AdminCollection[] }>(
          "/admin/collections?limit=100"
        )
        return res.collections ?? []
      },
      () => loadSandboxState().collections
    )
  },

  createCollection(payload: {
    title: string
    handle: string
    metadata?: Record<string, unknown>
  }): Promise<AdminCollection> {
    return callWithFallback(
      async () => {
        const res = await liveFetch<{ collection: AdminCollection }>(
          "/admin/collections",
          { method: "POST", body: JSON.stringify(payload) }
        )
        return res.collection
      },
      () =>
        withSandboxUpdate((s) => {
          const item: AdminCollection = {
            id: `pcol_${Date.now().toString(36)}`,
            title: payload.title,
            handle: payload.handle,
            metadata: payload.metadata ?? null,
            products: [],
            created_at: new Date().toISOString(),
          }
          s.collections.unshift(item)
          return item
        })
    )
  },

  deleteCollection(id: string): Promise<void> {
    return callWithFallback(
      async () => {
        await liveFetch(`/admin/collections/${id}`, { method: "DELETE" })
      },
      () =>
        withSandboxUpdate((s) => {
          s.collections = s.collections.filter((c) => c.id !== id)
        })
    )
  },

  listCategories(): Promise<AdminCategory[]> {
    return callWithFallback(
      async () => {
        const res = await liveFetch<{ product_categories: AdminCategory[] }>(
          "/admin/product-categories?limit=100"
        )
        return res.product_categories ?? []
      },
      () => loadSandboxState().categories
    )
  },

  // Inventory & Stock Locations
  listInventory(): Promise<AdminInventoryItem[]> {
    return callWithFallback(
      async () => {
        const res = await liveFetch<{ inventory_items: AdminInventoryItem[] }>(
          "/admin/inventory-items?limit=100"
        )
        return res.inventory_items ?? []
      },
      () => loadSandboxState().inventoryItems
    )
  },

  adjustInventory(
    itemId: string,
    locationId: string,
    newQuantity: number
  ): Promise<AdminInventoryItem> {
    return callWithFallback(
      async () => {
        await liveFetch(
          `/admin/inventory-items/${itemId}/location-levels/${locationId}`,
          {
            method: "POST",
            body: JSON.stringify({ stocked_quantity: newQuantity }),
          }
        )
        const res = await liveFetch<{ inventory_item: AdminInventoryItem }>(
          `/admin/inventory-items/${itemId}`
        )
        return res.inventory_item
      },
      () =>
        withSandboxUpdate((s) => {
          const item = s.inventoryItems.find((i) => i.id === itemId)
          if (!item) throw new Error("Item de estoque não encontrado")
          const lvl = item.location_levels.find(
            (l) => l.location_id === locationId
          )
          if (lvl) {
            lvl.stocked_quantity = Math.max(0, newQuantity)
            lvl.available_quantity = Math.max(
              0,
              lvl.stocked_quantity - lvl.reserved_quantity
            )
          }
          item.stocked_quantity = item.location_levels.reduce(
            (acc, l) => acc + l.stocked_quantity,
            0
          )
          return item
        })
    )
  },

  listStockLocations(): Promise<AdminStockLocation[]> {
    return callWithFallback(
      async () => {
        const res = await liveFetch<{ stock_locations: AdminStockLocation[] }>(
          "/admin/stock-locations?limit=50"
        )
        return res.stock_locations ?? []
      },
      () => loadSandboxState().stockLocations
    )
  },

  // Orders & Draft Orders
  listOrders(): Promise<AdminOrder[]> {
    return callWithFallback(
      async () => {
        const res = await liveFetch<{ orders: AdminOrder[] }>(
          "/admin/orders?limit=100"
        )
        return res.orders ?? []
      },
      () => loadSandboxState().orders
    )
  },

  getOrder(id: string): Promise<AdminOrder | null> {
    return callWithFallback(
      async () => {
        const res = await liveFetch<{ order: AdminOrder }>(`/admin/orders/${id}`)
        return res.order ?? null
      },
      () => loadSandboxState().orders.find((o) => o.id === id) ?? null
    )
  },

  captureOrderPayment(id: string): Promise<AdminOrder> {
    return callWithFallback(
      async () => {
        const res = await liveFetch<{ order: AdminOrder }>(
          `/admin/orders/${id}/capture`,
          { method: "POST" }
        )
        return res.order
      },
      () =>
        withSandboxUpdate((s) => {
          const order = s.orders.find((o) => o.id === id)
          if (!order) throw new Error("Pedido não encontrado")
          order.payment_status = "captured"
          order.timeline = [
            {
              id: `tl_${Date.now()}`,
              message: "Pagamento capturado manualmente pelo operador.",
              created_at: new Date().toISOString(),
              type: "payment",
            },
            ...(order.timeline ?? []),
          ]
          return order
        })
    )
  },

  fulfillOrder(id: string): Promise<AdminOrder> {
    return callWithFallback(
      async () => {
        const res = await liveFetch<{ order: AdminOrder }>(
          `/admin/orders/${id}/fulfillments`,
          { method: "POST", body: JSON.stringify({}) }
        )
        return res.order
      },
      () =>
        withSandboxUpdate((s) => {
          const order = s.orders.find((o) => o.id === id)
          if (!order) throw new Error("Pedido não encontrado")
          order.fulfillment_status = "shipped"
          order.status = "completed"
          order.timeline = [
            {
              id: `tl_${Date.now()}`,
              message: "Envio criado e marcado como despachado.",
              created_at: new Date().toISOString(),
              type: "fulfillment",
            },
            ...(order.timeline ?? []),
          ]
          return order
        })
    )
  },

  cancelOrder(id: string): Promise<AdminOrder> {
    return callWithFallback(
      async () => {
        const res = await liveFetch<{ order: AdminOrder }>(
          `/admin/orders/${id}/cancel`,
          { method: "POST" }
        )
        return res.order
      },
      () =>
        withSandboxUpdate((s) => {
          const order = s.orders.find((o) => o.id === id)
          if (!order) throw new Error("Pedido não encontrado")
          order.status = "canceled"
          order.fulfillment_status = "canceled"
          order.timeline = [
            {
              id: `tl_${Date.now()}`,
              message: "Pedido cancelado.",
              created_at: new Date().toISOString(),
              type: "info",
            },
            ...(order.timeline ?? []),
          ]
          return order
        })
    )
  },

  notifyOrder(
    id: string,
    channel: "whatsapp" | "email",
    template: string
  ): Promise<{ ok: boolean }> {
    return callWithFallback(
      () =>
        liveFetch<{ ok: boolean }>(`/admin/mystore/orders/${id}/notify`, {
          method: "POST",
          body: JSON.stringify({ channel, template }),
        }),
      () =>
        withSandboxUpdate((s) => {
          const order = s.orders.find((o) => o.id === id)
          if (order) {
            order.timeline = [
              {
                id: `tl_${Date.now()}`,
                message: `Notificação enviada via ${channel === "whatsapp" ? "WhatsApp" : "Email"} (${template}).`,
                created_at: new Date().toISOString(),
                type: "info",
              },
              ...(order.timeline ?? []),
            ]
          }
          return { ok: true }
        })
    )
  },

  listDraftOrders(): Promise<AdminDraftOrder[]> {
    return callWithFallback(
      async () => {
        const res = await liveFetch<{ draft_orders: AdminDraftOrder[] }>(
          "/admin/draft-orders?limit=100"
        )
        return res.draft_orders ?? []
      },
      () => loadSandboxState().draftOrders
    )
  },

  createDraftOrder(
    payload: Omit<AdminDraftOrder, "id" | "display_id" | "status" | "created_at">
  ): Promise<AdminDraftOrder> {
    return callWithFallback(
      async () => {
        const res = await liveFetch<{ draft_order: AdminDraftOrder }>(
          "/admin/draft-orders",
          { method: "POST", body: JSON.stringify(payload) }
        )
        return res.draft_order
      },
      () =>
        withSandboxUpdate((s) => {
          const nextNum =
            s.draftOrders.reduce((max, d) => Math.max(max, d.display_id), 100) + 1
          const draft: AdminDraftOrder = {
            ...payload,
            id: `dorder_${Date.now().toString(36)}`,
            display_id: nextNum,
            status: "open",
            created_at: new Date().toISOString(),
          }
          s.draftOrders.unshift(draft)
          return draft
        })
    )
  },

  completeDraftOrder(id: string): Promise<AdminOrder> {
    return callWithFallback(
      async () => {
        const res = await liveFetch<{ order: AdminOrder }>(
          `/admin/draft-orders/${id}/convert-to-order`,
          { method: "POST" }
        )
        return res.order
      },
      () =>
        withSandboxUpdate((s) => {
          const draft = s.draftOrders.find((d) => d.id === id)
          if (!draft) throw new Error("Rascunho não encontrado")
          draft.status = "completed"
          const nextDisplayId =
            s.orders.reduce((max, o) => Math.max(max, o.display_id), 1000) + 1
          const order: AdminOrder = {
            id: `order_${Date.now().toString(36)}`,
            display_id: nextDisplayId,
            status: "pending",
            payment_status: "awaiting",
            fulfillment_status: "not_fulfilled",
            currency_code: draft.currency_code,
            email: draft.email,
            customer_id: draft.customer_id,
            items: draft.items,
            subtotal: draft.subtotal,
            discount_total: 0,
            shipping_total: 0,
            tax_total: draft.tax_total,
            total: draft.total,
            notes: draft.note ?? null,
            sales_channel: { id: "sc_online", name: "Loja Virtual" },
            timeline: [
              {
                id: `tl_${Date.now()}`,
                message: `Convertido a partir do rascunho #D${draft.display_id}.`,
                created_at: new Date().toISOString(),
                type: "info",
              },
            ],
            created_at: new Date().toISOString(),
          }
          s.orders.unshift(order)
          return order
        })
    )
  },

  // Customers
  listCustomers(): Promise<AdminCustomer[]> {
    return callWithFallback(
      async () => {
        const res = await liveFetch<{ customers: AdminCustomer[] }>(
          "/admin/customers?limit=100"
        )
        return res.customers ?? []
      },
      () => loadSandboxState().customers
    )
  },

  getCustomer(id: string): Promise<AdminCustomer | null> {
    return callWithFallback(
      async () => {
        const res = await liveFetch<{ customer: AdminCustomer }>(
          `/admin/customers/${id}`
        )
        return res.customer ?? null
      },
      () => loadSandboxState().customers.find((c) => c.id === id) ?? null
    )
  },

  createCustomer(
    payload: Omit<AdminCustomer, "id" | "created_at" | "has_account">
  ): Promise<AdminCustomer> {
    return callWithFallback(
      async () => {
        const res = await liveFetch<{ customer: AdminCustomer }>(
          "/admin/customers",
          { method: "POST", body: JSON.stringify(payload) }
        )
        return res.customer
      },
      () =>
        withSandboxUpdate((s) => {
          const customer: AdminCustomer = {
            ...payload,
            id: `cus_${Date.now().toString(36)}`,
            has_account: false,
            orders_count: 0,
            total_spent: 0,
            created_at: new Date().toISOString(),
          }
          s.customers.unshift(customer)
          return customer
        })
    )
  },

  // Promotions
  listPromotions(): Promise<AdminPromotion[]> {
    return callWithFallback(
      async () => {
        const res = await liveFetch<{ promotions: AdminPromotion[] }>(
          "/admin/promotions?limit=100"
        )
        return res.promotions ?? []
      },
      () => loadSandboxState().promotions
    )
  },

  createPromotion(
    payload: Omit<AdminPromotion, "id" | "usage_count" | "created_at">
  ): Promise<AdminPromotion> {
    return callWithFallback(
      async () => {
        const res = await liveFetch<{ promotion: AdminPromotion }>(
          "/admin/promotions",
          { method: "POST", body: JSON.stringify(payload) }
        )
        return res.promotion
      },
      () =>
        withSandboxUpdate((s) => {
          const promo: AdminPromotion = {
            ...payload,
            id: `promo_${Date.now().toString(36)}`,
            usage_count: 0,
            created_at: new Date().toISOString(),
          }
          s.promotions.unshift(promo)
          return promo
        })
    )
  },

  togglePromotionStatus(id: string): Promise<AdminPromotion> {
    return callWithFallback(
      async () => {
        const current = await liveFetch<{ promotion: AdminPromotion }>(
          `/admin/promotions/${id}`
        )
        const nextStatus =
          current.promotion.status === "active" ? "inactive" : "active"
        const res = await liveFetch<{ promotion: AdminPromotion }>(
          `/admin/promotions/${id}`,
          { method: "POST", body: JSON.stringify({ status: nextStatus }) }
        )
        return res.promotion
      },
      () =>
        withSandboxUpdate((s) => {
          const promo = s.promotions.find((p) => p.id === id)
          if (!promo) throw new Error("Desconto não encontrado")
          promo.status = promo.status === "active" ? "inactive" : "active"
          return promo
        })
    )
  },

  deletePromotion(id: string): Promise<void> {
    return callWithFallback(
      async () => {
        await liveFetch(`/admin/promotions/${id}`, { method: "DELETE" })
      },
      () =>
        withSandboxUpdate((s) => {
          s.promotions = s.promotions.filter((p) => p.id !== id)
        })
    )
  },

  // Markets / Regions / Sales Channels / Price Lists
  listRegions(): Promise<AdminRegion[]> {
    return callWithFallback(
      async () => {
        const res = await liveFetch<{ regions: AdminRegion[] }>(
          "/admin/regions?limit=50"
        )
        return res.regions ?? []
      },
      () => loadSandboxState().regions
    )
  },

  createRegion(payload: {
    name: string
    currency_code: string
    automatic_taxes: boolean
    countries: string[]
  }): Promise<AdminRegion> {
    return callWithFallback(
      async () => {
        const res = await liveFetch<{ region: AdminRegion }>("/admin/regions", {
          method: "POST",
          body: JSON.stringify(payload),
        })
        return res.region
      },
      () =>
        withSandboxUpdate((s) => {
          const region: AdminRegion = {
            id: `reg_${Date.now().toString(36)}`,
            name: payload.name,
            currency_code: payload.currency_code.toLowerCase(),
            automatic_taxes: payload.automatic_taxes,
            tax_rate: 14,
            countries: payload.countries.map((iso) => ({
              iso_2: iso.toLowerCase(),
              display_name: iso.toUpperCase(),
            })),
            payment_providers: [{ id: "pp_appypay_gpo", is_enabled: true }],
            created_at: new Date().toISOString(),
          }
          s.regions.unshift(region)
          return region
        })
    )
  },

  listSalesChannels(): Promise<AdminSalesChannel[]> {
    return callWithFallback(
      async () => {
        const res = await liveFetch<{ sales_channels: AdminSalesChannel[] }>(
          "/admin/sales-channels?limit=50"
        )
        return res.sales_channels ?? []
      },
      () => loadSandboxState().salesChannels
    )
  },

  listPriceLists(): Promise<AdminPriceList[]> {
    return callWithFallback(
      async () => {
        const res = await liveFetch<{ price_lists: AdminPriceList[] }>(
          "/admin/price-lists?limit=50"
        )
        return res.price_lists ?? []
      },
      () => loadSandboxState().priceLists
    )
  },

  createPriceList(payload: {
    title: string
    description?: string
    type: "sale" | "override"
    currency_code: string
    adjustment_percentage: number
  }): Promise<AdminPriceList> {
    return callWithFallback(
      async () => {
        const res = await liveFetch<{ price_list: AdminPriceList }>(
          "/admin/price-lists",
          {
            method: "POST",
            body: JSON.stringify({
              title: payload.title,
              description: payload.description,
              type: payload.type,
              status: "active",
            }),
          }
        )
        return res.price_list
      },
      () =>
        withSandboxUpdate((s) => {
          const pl: AdminPriceList = {
            id: `pl_${Date.now().toString(36)}`,
            title: payload.title,
            description: payload.description,
            type: payload.type,
            status: "active",
            currency_code: payload.currency_code,
            adjustment_percentage: payload.adjustment_percentage,
            prices_count: 0,
            created_at: new Date().toISOString(),
          }
          s.priceLists.unshift(pl)
          return pl
        })
    )
  },

  // Settings & MyShop Multi-Tenant
  getStoreProfile() {
    return callWithFallback(
      async () => {
        const res = await liveFetch<{ stores: { name: string; default_currency_code?: string }[] }>(
          "/admin/stores"
        )
        const s = res.stores?.[0]
        return {
          name: s?.name || "A minha loja 2",
          default_currency_code: s?.default_currency_code || "aoa",
          support_email: "suporte@myshop.ao",
          phone: "+244 923 456 789",
          country: "AO",
          timezone: "Africa/Luanda",
        }
      },
      () => loadSandboxState().storeProfile
    )
  },

  updateStoreProfile(patch: Partial<SandboxState["storeProfile"]>) {
    return callWithFallback(
      async () => {
        const list = await liveFetch<{ stores: { id: string }[] }>("/admin/stores")
        const id = list.stores?.[0]?.id
        if (id && patch.name) {
          await liveFetch(`/admin/stores/${id}`, {
            method: "POST",
            body: JSON.stringify({ name: patch.name }),
          })
        }
        return patch
      },
      () =>
        withSandboxUpdate((s) => {
          s.storeProfile = { ...s.storeProfile, ...patch }
          return s.storeProfile
        })
    )
  },

  listUsers(): Promise<AdminUser[]> {
    return callWithFallback(
      async () => {
        const res = await liveFetch<{ users: AdminUser[] }>("/admin/users")
        return res.users ?? []
      },
      () => loadSandboxState().users
    )
  },

  listApiKeys() {
    return callWithFallback(
      async () => {
        const res = await liveFetch<{ api_keys: SandboxState["apiKeys"] }>(
          "/admin/api-keys"
        )
        return res.api_keys ?? []
      },
      () => loadSandboxState().apiKeys
    )
  },

  createApiKey(title: string, type: "publishable" | "secret") {
    return callWithFallback(
      async () => {
        const res = await liveFetch<{ api_key: SandboxState["apiKeys"][number] }>(
          "/admin/api-keys",
          { method: "POST", body: JSON.stringify({ title, type }) }
        )
        return res.api_key
      },
      () =>
        withSandboxUpdate((s) => {
          const item = {
            id: `apk_${Date.now().toString(36)}`,
            title,
            type,
            token: `${type === "publishable" ? "pk" : "sk"}_myshop_${Math.random().toString(36).slice(2, 12)}`,
            created_at: new Date().toISOString(),
          }
          s.apiKeys.unshift(item)
          return item
        })
    )
  },

  listMyshopStores(): Promise<MyshopStore[]> {
    return callWithFallback(
      async () => {
        const res = await liveFetch<{ stores: MyshopStore[] }>(
          "/admin/mystore/stores"
        )
        return res.stores ?? []
      },
      () => loadSandboxState().myshopStores
    )
  },

  createMyshopStore(payload: {
    name: string
    slug: string
    primary_domain: string
    default_country_code: string
  }): Promise<MyshopStore> {
    return callWithFallback(
      () =>
        liveFetch<MyshopStore>("/admin/mystore/stores", {
          method: "POST",
          body: JSON.stringify(payload),
        }),
      () =>
        withSandboxUpdate((s) => {
          const store: MyshopStore = {
            id: `store_${Date.now().toString(36)}`,
            name: payload.name,
            slug: payload.slug,
            status: "active",
            primary_domain: payload.primary_domain,
            default_country_code: payload.default_country_code,
            theme_id: "horizon",
            theme_version: "4.5.1",
            published_revision: 1,
          }
          s.myshopStores.unshift(store)
          return store
        })
    )
  },

  toggleMyshopStoreStatus(id: string): Promise<MyshopStore> {
    return callWithFallback(
      async () => {
        const stores = await liveFetch<{ stores: MyshopStore[] }>(
          "/admin/mystore/stores"
        )
        const target = stores.stores.find((s) => s.id === id)
        const nextStatus = target?.status === "active" ? "suspended" : "active"
        return liveFetch<MyshopStore>(`/admin/mystore/stores/${id}/status`, {
          method: "POST",
          body: JSON.stringify({ status: nextStatus }),
        })
      },
      () =>
        withSandboxUpdate((s) => {
          const store = s.myshopStores.find((st) => st.id === id)
          if (!store) throw new Error("Loja não encontrada")
          store.status = store.status === "active" ? "suspended" : "active"
          return store
        })
    )
  },

  listIntegrations(): Promise<IntegrationStatusItem[]> {
    return callWithFallback(
      async () => {
        const res = await liveFetch<{
          integrations?: { items?: IntegrationStatusItem[] }
        }>("/admin/mystore/health")
        return res.integrations?.items ?? []
      },
      () => loadSandboxState().integrations
    )
  },

  testAppyPay(): Promise<{ ok: boolean; message: string }> {
    return callWithFallback(
      () =>
        liveFetch<{ ok: boolean; message: string }>(
          "/admin/mystore/integrations/appypay/test",
          { method: "POST" }
        ),
      () => ({
        ok: true,
        message: "Ligação AppyPay (Entidade 00191) validada em modo sandbox.",
      })
    )
  },
}
