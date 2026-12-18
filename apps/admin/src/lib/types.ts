export type AdminUser = {
  id: string
  email: string
  first_name?: string | null
  last_name?: string | null
  role?: string
  avatar_url?: string | null
  created_at?: string
}

export type ProductStatus = "published" | "draft" | "proposed" | "rejected"

export type ProductOption = {
  id: string
  title: string
  values: { id: string; value: string }[]
}

export type ProductVariantPrice = {
  id?: string
  currency_code: string
  amount: number
}

export type ProductVariant = {
  id: string
  title: string
  sku?: string | null
  barcode?: string | null
  inventory_quantity: number
  manage_inventory?: boolean
  allow_backorder?: boolean
  prices: ProductVariantPrice[]
  options?: Record<string, string>
}

export type AdminProduct = {
  id: string
  title: string
  handle: string
  subtitle?: string | null
  description?: string | null
  status: ProductStatus
  thumbnail?: string | null
  images?: { id: string; url: string }[]
  collection_id?: string | null
  collection?: { id: string; title: string } | null
  categories?: { id: string; name: string }[]
  tags?: { id: string; value: string }[]
  type?: { id: string; value: string } | null
  weight?: number | null
  length?: number | null
  height?: number | null
  width?: number | null
  hs_code?: string | null
  origin_country?: string | null
  sales_channels?: { id: string; name: string }[]
  options: ProductOption[]
  variants: ProductVariant[]
  metadata?: Record<string, unknown> | null
  created_at: string
  updated_at: string
}

export type AdminCollection = {
  id: string
  title: string
  handle: string
  metadata?: Record<string, unknown> | null
  products?: { id: string }[]
  created_at: string
}

export type AdminCategory = {
  id: string
  name: string
  handle: string
  is_active: boolean
  parent_category_id?: string | null
}

export type AdminInventoryItem = {
  id: string
  sku: string
  title?: string | null
  requires_shipping: boolean
  stocked_quantity: number
  reserved_quantity: number
  location_levels: {
    id: string
    location_id: string
    location_name?: string
    stocked_quantity: number
    reserved_quantity: number
    available_quantity: number
  }[]
}

export type AdminStockLocation = {
  id: string
  name: string
  address?: {
    address_1?: string
    city?: string
    country_code?: string
  } | null
}

export type OrderItem = {
  id: string
  title: string
  variant_title?: string | null
  sku?: string | null
  thumbnail?: string | null
  quantity: number
  unit_price: number
  total: number
}

export type AdminOrder = {
  id: string
  display_id: number
  status: "pending" | "completed" | "canceled" | "archived"
  payment_status: "awaiting" | "captured" | "refunded" | "partially_refunded" | "not_paid"
  fulfillment_status: "not_fulfilled" | "fulfilled" | "shipped" | "delivered" | "canceled"
  currency_code: string
  email: string
  customer_id?: string
  customer?: {
    id: string
    first_name?: string | null
    last_name?: string | null
    email: string
    phone?: string | null
  }
  shipping_address?: {
    first_name?: string
    last_name?: string
    address_1?: string
    city?: string
    province?: string
    country_code?: string
    phone?: string
  } | null
  items: OrderItem[]
  subtotal: number
  discount_total: number
  shipping_total: number
  tax_total: number
  total: number
  sales_channel?: { id: string; name: string } | null
  notes?: string | null
  timeline?: { id: string; message: string; created_at: string; type: "info" | "payment" | "fulfillment" }[]
  created_at: string
}

export type AdminDraftOrder = {
  id: string
  display_id: number
  status: "open" | "completed"
  currency_code: string
  email: string
  customer_id?: string
  items: OrderItem[]
  subtotal: number
  tax_total: number
  total: number
  note?: string | null
  created_at: string
}

export type AdminCustomer = {
  id: string
  email: string
  first_name?: string | null
  last_name?: string | null
  phone?: string | null
  has_account: boolean
  orders_count?: number
  total_spent?: number
  groups?: { id: string; name: string }[]
  addresses?: {
    id: string
    address_1: string
    city: string
    province?: string
    country_code: string
    is_default_shipping?: boolean
  }[]
  metadata?: Record<string, unknown> | null
  created_at: string
}

export type PromotionKind =
  | "product_discount"
  | "buy_x_get_y"
  | "order_discount"
  | "free_shipping"

export type AdminPromotion = {
  id: string
  code: string
  is_automatic: boolean
  status: "active" | "inactive" | "draft"
  type: "standard" | "buyget"
  kind: PromotionKind
  application_method: {
    type: "percentage" | "fixed"
    target_type: "items" | "order" | "shipping_methods"
    value: number
    currency_code?: string
    allocation?: "each" | "across"
    buy_rules_min_quantity?: number
    apply_to_quantity?: number
  }
  min_requirement?: {
    type: "none" | "amount" | "quantity"
    value?: number
  }
  usage_limit?: number | null
  usage_count: number
  limit_one_per_customer?: boolean
  starts_at?: string | null
  ends_at?: string | null
  created_at: string
}

export type AdminRegion = {
  id: string
  name: string
  currency_code: string
  automatic_taxes: boolean
  tax_rate?: number
  countries: { iso_2: string; display_name: string }[]
  payment_providers: { id: string; is_enabled: boolean }[]
  created_at: string
}

export type AdminSalesChannel = {
  id: string
  name: string
  description?: string | null
  is_disabled: boolean
}

export type AdminPriceList = {
  id: string
  title: string
  description?: string | null
  type: "sale" | "override"
  status: "active" | "draft"
  currency_code?: string
  adjustment_percentage?: number
  prices_count: number
  created_at: string
}

export type MyshopStore = {
  id: string
  name: string
  slug: string
  status: "active" | "suspended"
  primary_domain: string
  default_country_code: string
  theme_id?: string | null
  theme_version?: string | null
  published_revision: number
}

export type MystoreOverview = {
  metrics: {
    stores_total: number
    stores_active: number
    stores_published: number
    orders_total: number
    gross_revenue_aoa: number
    products_total: number
  }
  stores: MyshopStore[]
  recent_orders: {
    id: string
    display_id?: number
    email?: string | null
    currency_code?: string
    total?: number
    status?: string
    payment_status?: string
    created_at?: string
  }[]
  storage: {
    provider: string
    configured: boolean
    bucket: string | null
    endpoint: string | null
  }
  checklist: {
    id: string
    label: string
    done: boolean
    detail: string
    href: string
  }[]
}

export type IntegrationStatusItem = {
  id: string
  name: string
  category: string
  configured: boolean
  detail: string
}
