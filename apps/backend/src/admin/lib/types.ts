import type { AdminMystoreStore } from "./design-tokens"

export type DataSourceMode = "live" | "sandbox"

export type OverviewMetrics = {
  stores_total: number
  stores_active: number
  stores_published: number
  orders_total: number
  gross_revenue_aoa: number
  products_total: number
  published_products_total?: number
}

export type OverviewOrderRow = {
  id: string
  display_id: number
  email: string | null
  customer_name?: string
  currency_code: string
  total: number
  status: string
  payment_status: "captured" | "awaiting" | "canceled" | "refunded" | string
  fulfillment_status: "fulfilled" | "not_fulfilled" | "shipped" | string
  payment_method?: string
  created_at: string
  items_count?: number
  shipping_phone?: string | null
  shipping_city?: string | null
}

export type OverviewChecklistItem = {
  id: string
  label: string
  done: boolean
  detail: string
  href: string
}

export type OverviewResponse = {
  active_store_id?: string | null
  metrics: OverviewMetrics
  stores: {
    id: string
    name: string
    slug: string
    status: "active" | "suspended"
    primary_domain: string
    sales_channel_id?: string | null
    default_country_code: string
    theme_id: string | null
    theme_version: string | null
    published_revision: number
  }[]
  recent_orders: OverviewOrderRow[]
  recent_publications: {
    id: string
    store_id: string
    publication_number: number
    theme_id: string
    theme_version: string
    published_by: string
    published_at: string
  }[]
  storage: {
    provider: string
    configured: boolean
    bucket: string | null
  }
  checklist: OverviewChecklistItem[]
}

export type ProductItem = {
  id: string
  title: string
  handle: string
  description: string
  status: "published" | "draft" | "proposed" | "rejected"
  thumbnail: string | null
  images?: string[]
  video_urls?: string[]
  vendor: string
  product_type: string
  collection_id?: string | null
  collection_title?: string | null
  tags: string[]
  price_aoa: number
  compare_at_aoa?: number | null
  cost_aoa?: number | null
  sku: string
  inventory_quantity: number
  weight_grams?: number
  sales_channels: string[]
  seo_title?: string
  seo_description?: string
  variants_count: number
  updated_at: string
}

export type CollectionItem = {
  id: string
  title: string
  handle: string
  products_count: number
  description?: string
  updated_at: string
}

export type InventoryRow = {
  id: string
  location_id?: string | null
  sku: string
  product_title: string
  variant_title: string
  location_name: string
  committed: number
  available: number
  incoming: number
  on_hand: number
  updated_at: string
}

export type AnalyticsRangeKey = "today" | "7d" | "30d"

export type AnalyticsResponse = {
  store: {
    id: string
    name: string
    slug: string
    status: "active" | "suspended"
    primary_domain: string
    sales_channel_id: string | null
  } | null
  scope: "store" | "all"
  truncated?: boolean
  range: AnalyticsRangeKey
  currency: string
  has_data: boolean
  available_currencies: string[]
  summary: {
    gross_sales: number
    discounts: number
    refunds: number
    net_sales: number
    shipping: number
    taxes: number
    total_sales: number
    avg_order_value: number
    orders_count: number
    valid_orders_count: number
    canceled_orders_count: number
    paid_orders_count: number
    payment_rate: number
  }
  previous_summary: {
    gross_sales: number
    discounts: number
    refunds: number
    net_sales: number
    shipping: number
    taxes: number
    total_sales: number
    avg_order_value: number
    orders_count: number
    valid_orders_count: number
    canceled_orders_count: number
    paid_orders_count: number
    payment_rate: number
  }
  deltas: {
    gross_sales_pct: number | null
    avg_order_value_pct: number | null
    orders_count_pct: number | null
    payment_rate_pts: number | null
  }
  series: Array<{
    key: string
    label: string
    atual: number
    anterior: number
    orders_atual: number
    orders_anterior: number
  }>
  channels: Array<{
    id: string
    label: string
    detail: string
    orders_count: number
    total: number
  }>
  top_products: Array<{
    id: string
    title: string
    units: number
    revenue: number
  }>
}

export type DraftOrderItem = {
  id: string
  display_id: number
  customer_name: string
  customer_email: string
  status: "open" | "completed" | "canceled"
  total_aoa: number
  items_count: number
  created_at: string
  notes?: string
}

export type CustomerItem = {
  id: string
  first_name: string
  last_name: string
  email: string
  phone: string
  city: string
  orders_count: number
  total_spent_aoa: number
  accepts_marketing: boolean
  has_account: boolean
  created_at: string
}

export type PromotionType =
  | "amount_off_products"
  | "amount_off_order"
  | "buy_x_get_y"
  | "free_shipping"

export type PromotionItem = {
  id: string
  code: string
  title: string
  type: PromotionType
  value_type: "percentage" | "fixed"
  value: number
  status: "active" | "draft" | "expired"
  usage_count: number
  usage_limit: number | null
  starts_at: string
  ends_at: string | null
  min_order_aoa?: number
}

export type MarketRegionItem = {
  id: string
  name: string
  currency_code: string
  countries: string[]
  tax_rate: number
  automatic_taxes: boolean
  payment_providers: string[]
  status: "active" | "inactive"
}

export type SalesChannelItem = {
  id: string
  name: string
  description: string
  is_disabled: boolean
  products_count: number
}

export type PriceListItem = {
  id: string
  title: string
  description: string
  type: "sale" | "override"
  status: "active" | "draft"
  currency_code: string
  prices_count: number
  starts_at?: string | null
}

export type IntegrationHealthItem = {
  id:
    | "appypay"
    | "whatsapp"
    | "resend"
    | "tigris_storage"
    | "meilisearch"
    | "redis_infra"
    | "trigger_dev"
    | "cloudflare_saas"
    | "sentry"
  name: string
  category: "payment" | "notification" | "storage" | "search" | "infrastructure"
  configured: boolean
  mode: "live" | "sandbox" | "fallback"
  summary: string
  requiredEnvVars: string[]
}

export type IntegrationsHealthResponse = {
  cache: {
    provider: "redis" | "memory"
    memoryEntries: number
    hits?: number
    misses?: number
    hitRate?: number
  }
  rate_limit: {
    backend: "redis" | "memory"
    activeBuckets: number
    totalRequestsTracked: number
  }
  queue: {
    driver: "bullmq-redis" | "in-process"
    queues: {
      name: string
      waiting: number
      active: number
      completed: number
      failed: number
    }[]
  }
  integrations: {
    checkedAt: string
    items: IntegrationHealthItem[]
  }
}

export type SandboxDataset = {
  stores: AdminMystoreStore[]
  products: ProductItem[]
  collections: CollectionItem[]
  inventory: InventoryRow[]
  orders: OverviewOrderRow[]
  draftOrders: DraftOrderItem[]
  customers: CustomerItem[]
  promotions: PromotionItem[]
  regions: MarketRegionItem[]
  salesChannels: SalesChannelItem[]
  priceLists: PriceListItem[]
}
