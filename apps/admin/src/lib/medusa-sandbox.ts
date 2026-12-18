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

const SANDBOX_STORAGE_KEY = "myshop_admin_sandbox_v1"

export type SandboxState = {
  user: AdminUser
  storeProfile: {
    name: string
    default_currency_code: string
    support_email: string
    phone: string
    country: string
    timezone: string
  }
  products: AdminProduct[]
  collections: AdminCollection[]
  categories: AdminCategory[]
  stockLocations: AdminStockLocation[]
  inventoryItems: AdminInventoryItem[]
  orders: AdminOrder[]
  draftOrders: AdminDraftOrder[]
  customers: AdminCustomer[]
  promotions: AdminPromotion[]
  regions: AdminRegion[]
  salesChannels: AdminSalesChannel[]
  priceLists: AdminPriceList[]
  users: AdminUser[]
  apiKeys: {
    id: string
    title: string
    type: "publishable" | "secret"
    token: string
    created_at: string
  }[]
  myshopStores: MyshopStore[]
  integrations: IntegrationStatusItem[]
}

function createInitialSandboxState(): SandboxState {
  const now = new Date()
  const day = 86_400_000
  const isoAgo = (days: number, hours = 0) =>
    new Date(now.getTime() - days * day - hours * 3_600_000).toISOString()

  return {
    user: {
      id: "usr_01admin",
      email: "admin@myshop.ao",
      first_name: "Hugo",
      last_name: "Capolo",
      role: "admin",
      created_at: isoAgo(60),
    },
    storeProfile: {
      name: "A minha loja 2",
      default_currency_code: "aoa",
      support_email: "suporte@minhaloja.ao",
      phone: "+244 923 456 789",
      country: "AO",
      timezone: "Africa/Luanda",
    },
    stockLocations: [
      {
        id: "sloc_luanda",
        name: "Armazém Luanda — Talatona",
        address: {
          address_1: "Via S8, Condomínio Belas Business Park",
          city: "Luanda",
          country_code: "ao",
        },
      },
      {
        id: "sloc_benguela",
        name: "Centro Logístico Benguela",
        address: {
          address_1: "Rua 17 de Setembro, 42",
          city: "Benguela",
          country_code: "ao",
        },
      },
    ],
    salesChannels: [
      {
        id: "sc_online",
        name: "Loja Virtual",
        description: "Montra web principal MyShop",
        is_disabled: false,
      },
      {
        id: "sc_pos",
        name: "Ponto de Venda (POS)",
        description: "Balcão físico Luanda",
        is_disabled: false,
      },
    ],
    collections: [
      {
        id: "pcol_destaques",
        title: "Página inicial",
        handle: "pagina-inicial",
        products: [{ id: "prod_01" }, { id: "prod_02" }],
        created_at: isoAgo(30),
      },
      {
        id: "pcol_essenciais",
        title: "Essenciais de Verão",
        handle: "essenciais-verao",
        products: [{ id: "prod_01" }, { id: "prod_03" }],
        created_at: isoAgo(18),
      },
    ],
    categories: [
      {
        id: "pcat_vestuario",
        name: "Vestuário e acessórios",
        handle: "vestuario-e-acessorios",
        is_active: true,
      },
      {
        id: "pcat_calcado",
        name: "Calçado",
        handle: "calcado",
        is_active: true,
      },
      {
        id: "pcat_casa",
        name: "Casa e decoração",
        handle: "casa-e-decoracao",
        is_active: true,
      },
    ],
    products: [
      {
        id: "prod_01",
        title: "T-Shirt Algodão Orgânico Horizonte",
        handle: "t-shirt-algodao-horizonte",
        description:
          "Malha 100% algodão penteado de 210gsm, corte descontraído ideal para o clima de Luanda.",
        status: "published",
        collection_id: "pcol_destaques",
        collection: { id: "pcol_destaques", title: "Página inicial" },
        categories: [{ id: "pcat_vestuario", name: "Vestuário e acessórios" }],
        tags: [{ id: "tag_1", value: "Algodão" }, { id: "tag_2", value: "Novidade" }],
        type: { id: "ptyp_1", value: "Camisola" },
        weight: 0.25,
        length: 28,
        width: 22,
        height: 3,
        sales_channels: [
          { id: "sc_online", name: "Loja Virtual" },
          { id: "sc_pos", name: "Ponto de Venda (POS)" },
        ],
        options: [
          {
            id: "opt_size",
            title: "Tamanho",
            values: [
              { id: "val_m", value: "M" },
              { id: "val_l", value: "L" },
            ],
          },
        ],
        variants: [
          {
            id: "var_01_m",
            title: "M / Terracota",
            sku: "TSH-HRZ-M",
            inventory_quantity: 42,
            manage_inventory: true,
            prices: [
              { currency_code: "aoa", amount: 18500 },
              { currency_code: "usd", amount: 21 },
            ],
          },
          {
            id: "var_01_l",
            title: "L / Terracota",
            sku: "TSH-HRZ-L",
            inventory_quantity: 28,
            manage_inventory: true,
            prices: [
              { currency_code: "aoa", amount: 18500 },
              { currency_code: "usd", amount: 21 },
            ],
          },
        ],
        created_at: isoAgo(24),
        updated_at: isoAgo(2),
      },
      {
        id: "prod_02",
        title: "Ténis Urbanos Atlântico",
        handle: "tenis-urbanos-atlantico",
        description:
          "Sola vulcanizada leve com palmilha anatómica para uso diário.",
        status: "published",
        collection_id: "pcol_destaques",
        collection: { id: "pcol_destaques", title: "Página inicial" },
        categories: [{ id: "pcat_calcado", name: "Calçado" }],
        tags: [{ id: "tag_3", value: "Best-seller" }],
        type: { id: "ptyp_2", value: "Calçado" },
        weight: 0.85,
        length: 33,
        width: 21,
        height: 12,
        sales_channels: [{ id: "sc_online", name: "Loja Virtual" }],
        options: [
          {
            id: "opt_shoe",
            title: "Número",
            values: [
              { id: "val_41", value: "41" },
              { id: "val_42", value: "42" },
            ],
          },
        ],
        variants: [
          {
            id: "var_02_41",
            title: "41",
            sku: "TEN-ATL-41",
            inventory_quantity: 15,
            manage_inventory: true,
            prices: [{ currency_code: "aoa", amount: 46000 }],
          },
          {
            id: "var_02_42",
            title: "42",
            sku: "TEN-ATL-42",
            inventory_quantity: 9,
            manage_inventory: true,
            prices: [{ currency_code: "aoa", amount: 46000 }],
          },
        ],
        created_at: isoAgo(16),
        updated_at: isoAgo(1),
      },
      {
        id: "prod_03",
        title: "Vaso Cerâmico Mussulo",
        handle: "vaso-ceramico-mussulo",
        description: "Peça artesanal em grés fosco cozido a alta temperatura.",
        status: "draft",
        collection_id: "pcol_essenciais",
        collection: { id: "pcol_essenciais", title: "Essenciais de Verão" },
        categories: [{ id: "pcat_casa", name: "Casa e decoração" }],
        tags: [{ id: "tag_4", value: "Artesanal" }],
        type: { id: "ptyp_3", value: "Decoração" },
        weight: 1.4,
        sales_channels: [{ id: "sc_online", name: "Loja Virtual" }],
        options: [],
        variants: [
          {
            id: "var_03_std",
            title: "Padrão",
            sku: "DEC-MSL-01",
            inventory_quantity: 12,
            manage_inventory: true,
            prices: [{ currency_code: "aoa", amount: 24900 }],
          },
        ],
        created_at: isoAgo(6),
        updated_at: isoAgo(1),
      },
    ],
    inventoryItems: [
      {
        id: "iitem_01",
        sku: "TSH-HRZ-M",
        title: "T-Shirt Algodão Orgânico Horizonte (M)",
        requires_shipping: true,
        stocked_quantity: 42,
        reserved_quantity: 3,
        location_levels: [
          {
            id: "ilev_01",
            location_id: "sloc_luanda",
            location_name: "Armazém Luanda — Talatona",
            stocked_quantity: 42,
            reserved_quantity: 3,
            available_quantity: 39,
          },
        ],
      },
      {
        id: "iitem_02",
        sku: "TSH-HRZ-L",
        title: "T-Shirt Algodão Orgânico Horizonte (L)",
        requires_shipping: true,
        stocked_quantity: 28,
        reserved_quantity: 0,
        location_levels: [
          {
            id: "ilev_02",
            location_id: "sloc_luanda",
            location_name: "Armazém Luanda — Talatona",
            stocked_quantity: 28,
            reserved_quantity: 0,
            available_quantity: 28,
          },
        ],
      },
      {
        id: "iitem_03",
        sku: "TEN-ATL-41",
        title: "Ténis Urbanos Atlântico (41)",
        requires_shipping: true,
        stocked_quantity: 15,
        reserved_quantity: 2,
        location_levels: [
          {
            id: "ilev_03",
            location_id: "sloc_luanda",
            location_name: "Armazém Luanda — Talatona",
            stocked_quantity: 15,
            reserved_quantity: 2,
            available_quantity: 13,
          },
        ],
      },
    ],
    customers: [
      {
        id: "cus_01",
        email: "mariana.silva@exemplo.ao",
        first_name: "Mariana",
        last_name: "Silva",
        phone: "+244 923 111 222",
        has_account: true,
        orders_count: 3,
        total_spent: 110500,
        groups: [{ id: "cg_vip", name: "Clientes VIP" }],
        addresses: [
          {
            id: "addr_01",
            address_1: "Rua Comandante Che Guevara, 84",
            city: "Luanda",
            province: "Luanda",
            country_code: "ao",
            is_default_shipping: true,
          },
        ],
        created_at: isoAgo(28),
      },
      {
        id: "cus_02",
        email: "joao.mendes@exemplo.ao",
        first_name: "João",
        last_name: "Mendes",
        phone: "+244 912 888 333",
        has_account: true,
        orders_count: 1,
        total_spent: 48500,
        groups: [],
        addresses: [
          {
            id: "addr_02",
            address_1: "Avenida Ho Chi Minh, Bloco B",
            city: "Luanda",
            province: "Luanda",
            country_code: "ao",
            is_default_shipping: true,
          },
        ],
        created_at: isoAgo(12),
      },
    ],
    orders: [
      {
        id: "order_01",
        display_id: 1004,
        status: "pending",
        payment_status: "awaiting",
        fulfillment_status: "not_fulfilled",
        currency_code: "aoa",
        email: "mariana.silva@exemplo.ao",
        customer_id: "cus_01",
        customer: {
          id: "cus_01",
          first_name: "Mariana",
          last_name: "Silva",
          email: "mariana.silva@exemplo.ao",
          phone: "+244 923 111 222",
        },
        shipping_address: {
          first_name: "Mariana",
          last_name: "Silva",
          address_1: "Rua Comandante Che Guevara, 84",
          city: "Luanda",
          province: "Luanda",
          country_code: "ao",
          phone: "+244 923 111 222",
        },
        items: [
          {
            id: "oi_1",
            title: "Ténis Urbanos Atlântico",
            variant_title: "41",
            sku: "TEN-ATL-41",
            quantity: 1,
            unit_price: 46000,
            total: 46000,
          },
          {
            id: "oi_2",
            title: "T-Shirt Algodão Orgânico Horizonte",
            variant_title: "M / Terracota",
            sku: "TSH-HRZ-M",
            quantity: 1,
            unit_price: 18500,
            total: 18500,
          },
        ],
        subtotal: 64500,
        discount_total: 0,
        shipping_total: 2500,
        tax_total: 0,
        total: 67000,
        sales_channel: { id: "sc_online", name: "Loja Virtual" },
        timeline: [
          {
            id: "tl_1",
            message: "Pedido #1004 criado via Loja Virtual (AppyPay Referência).",
            created_at: isoAgo(0, 3),
            type: "info",
          },
        ],
        created_at: isoAgo(0, 3),
      },
      {
        id: "order_02",
        display_id: 1003,
        status: "completed",
        payment_status: "captured",
        fulfillment_status: "shipped",
        currency_code: "aoa",
        email: "joao.mendes@exemplo.ao",
        customer_id: "cus_02",
        customer: {
          id: "cus_02",
          first_name: "João",
          last_name: "Mendes",
          email: "joao.mendes@exemplo.ao",
          phone: "+244 912 888 333",
        },
        shipping_address: {
          first_name: "João",
          last_name: "Mendes",
          address_1: "Avenida Ho Chi Minh, Bloco B",
          city: "Luanda",
          province: "Luanda",
          country_code: "ao",
          phone: "+244 912 888 333",
        },
        items: [
          {
            id: "oi_3",
            title: "Ténis Urbanos Atlântico",
            variant_title: "42",
            sku: "TEN-ATL-42",
            quantity: 1,
            unit_price: 46000,
            total: 46000,
          },
        ],
        subtotal: 46000,
        discount_total: 0,
        shipping_total: 2500,
        tax_total: 0,
        total: 48500,
        sales_channel: { id: "sc_online", name: "Loja Virtual" },
        timeline: [
          {
            id: "tl_2",
            message: "Pagamento capturado via Multicaixa Express (AppyPay).",
            created_at: isoAgo(2, 4),
            type: "payment",
          },
          {
            id: "tl_3",
            message: "Envio despachado de Talatona.",
            created_at: isoAgo(1, 6),
            type: "fulfillment",
          },
        ],
        created_at: isoAgo(2, 5),
      },
      {
        id: "order_03",
        display_id: 1002,
        status: "completed",
        payment_status: "captured",
        fulfillment_status: "delivered",
        currency_code: "aoa",
        email: "mariana.silva@exemplo.ao",
        customer_id: "cus_01",
        customer: {
          id: "cus_01",
          first_name: "Mariana",
          last_name: "Silva",
          email: "mariana.silva@exemplo.ao",
          phone: "+244 923 111 222",
        },
        items: [
          {
            id: "oi_4",
            title: "T-Shirt Algodão Orgânico Horizonte",
            variant_title: "M / Terracota",
            sku: "TSH-HRZ-M",
            quantity: 2,
            unit_price: 18500,
            total: 37000,
          },
        ],
        subtotal: 37000,
        discount_total: 3700,
        shipping_total: 2500,
        tax_total: 0,
        total: 35800,
        sales_channel: { id: "sc_online", name: "Loja Virtual" },
        timeline: [
          {
            id: "tl_4",
            message: "Pedido entregue ao cliente.",
            created_at: isoAgo(5),
            type: "fulfillment",
          },
        ],
        created_at: isoAgo(7),
      },
    ],
    draftOrders: [
      {
        id: "dorder_01",
        display_id: 105,
        status: "open",
        currency_code: "aoa",
        email: "mariana.silva@exemplo.ao",
        customer_id: "cus_01",
        items: [
          {
            id: "doi_1",
            title: "T-Shirt Algodão Orgânico Horizonte",
            variant_title: "L / Terracota",
            sku: "TSH-HRZ-L",
            quantity: 2,
            unit_price: 18500,
            total: 37000,
          },
        ],
        subtotal: 37000,
        tax_total: 0,
        total: 37000,
        note: "Pedido solicitado por telefone — aguarda confirmação de morada.",
        created_at: isoAgo(1),
      },
    ],
    promotions: [
      {
        id: "promo_01",
        code: "BEMVINDO10",
        is_automatic: false,
        status: "active",
        type: "standard",
        kind: "order_discount",
        application_method: {
          type: "percentage",
          target_type: "order",
          value: 10,
        },
        min_requirement: { type: "amount", value: 15000 },
        usage_limit: 500,
        usage_count: 14,
        limit_one_per_customer: true,
        starts_at: isoAgo(20),
        created_at: isoAgo(20),
      },
    ],
    regions: [
      {
        id: "reg_ao",
        name: "Angola (Principal)",
        currency_code: "aoa",
        automatic_taxes: true,
        tax_rate: 14,
        countries: [{ iso_2: "ao", display_name: "Angola" }],
        payment_providers: [
          { id: "pp_appypay_gpo", is_enabled: true },
          { id: "pp_appypay_ref", is_enabled: true },
        ],
        created_at: isoAgo(45),
      },
      {
        id: "reg_eu",
        name: "União Europeia",
        currency_code: "eur",
        automatic_taxes: true,
        tax_rate: 23,
        countries: [
          { iso_2: "pt", display_name: "Portugal" },
          { iso_2: "es", display_name: "Espanha" },
        ],
        payment_providers: [{ id: "pp_stripe", is_enabled: true }],
        created_at: isoAgo(30),
      },
    ],
    priceLists: [
      {
        id: "pl_01",
        title: "Campanha Luanda Express",
        description: "Preços promocionais para entregas em 24h",
        type: "sale",
        status: "active",
        currency_code: "aoa",
        adjustment_percentage: 10,
        prices_count: 3,
        created_at: isoAgo(10),
      },
    ],
    users: [
      {
        id: "usr_01admin",
        email: "admin@myshop.ao",
        first_name: "Hugo",
        last_name: "Capolo",
        role: "admin",
        created_at: isoAgo(60),
      },
      {
        id: "usr_02ops",
        email: "operacoes@myshop.ao",
        first_name: "Ana",
        last_name: "Ferreira",
        role: "member",
        created_at: isoAgo(22),
      },
    ],
    apiKeys: [
      {
        id: "apk_pub_01",
        title: "Montra Web Angola",
        type: "publishable",
        token: "pk_myshop_ao_78f9c2a1b4e5",
        created_at: isoAgo(40),
      },
    ],
    myshopStores: [
      {
        id: "store_01",
        name: "A minha loja 2",
        slug: "minha-loja-2",
        status: "active",
        primary_domain: "minha-loja-2.myshop.ao",
        default_country_code: "ao",
        theme_id: "horizon",
        theme_version: "4.5.1",
        published_revision: 3,
      },
      {
        id: "store_02",
        name: "Flagship Luanda",
        slug: "flagship-store",
        status: "active",
        primary_domain: "flagship.myshop.ao",
        default_country_code: "ao",
        theme_id: "horizon",
        theme_version: "4.5.1",
        published_revision: 7,
      },
    ],
    integrations: [
      {
        id: "appypay",
        name: "AppyPay (Multicaixa Express GPO & Referência)",
        category: "Pagamentos Angola",
        configured: true,
        detail: "Entidade 00191 configurada em modo sandbox.",
      },
      {
        id: "whatsapp",
        name: "WhatsApp Business Cloud API",
        category: "Notificações",
        configured: true,
        detail: "Templates PT (order_confirmation) prontos para envio.",
      },
      {
        id: "resend",
        name: "Resend Email Transacional",
        category: "Notificações",
        configured: false,
        detail: "Defina RESEND_API_KEY para faturas e alertas por email.",
      },
      {
        id: "b2",
        name: "Backblaze B2 Media Storage",
        category: "Armazenamento",
        configured: false,
        detail: "Configure B2_BUCKET e B2_KEY_ID para armazenamento S3.",
      },
      {
        id: "meilisearch",
        name: "Meilisearch Instantâneo",
        category: "Pesquisa",
        configured: false,
        detail: "Opcional para pesquisa instantânea multi-moeda AOA/EUR/USD.",
      },
    ],
  }
}

export function loadSandboxState(): SandboxState {
  try {
    const raw = localStorage.getItem(SANDBOX_STORAGE_KEY)
    if (raw) {
      return JSON.parse(raw) as SandboxState
    }
  } catch {
    // Ignore parse error and re-seed
  }
  const initial = createInitialSandboxState()
  saveSandboxState(initial)
  return initial
}

export function saveSandboxState(state: SandboxState): void {
  try {
    localStorage.setItem(SANDBOX_STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Ignore quota errors
  }
}

export function resetSandboxState(): SandboxState {
  const initial = createInitialSandboxState()
  saveSandboxState(initial)
  return initial
}

export function computeMystoreOverview(state: SandboxState): MystoreOverview {
  const activeStores = state.myshopStores.filter((s) => s.status === "active")
  const publishedStores = state.myshopStores.filter((s) => s.published_revision > 0)
  const grossRevenue = state.orders.reduce((sum, o) => sum + (o.total || 0), 0)

  return {
    metrics: {
      stores_total: state.myshopStores.length,
      stores_active: activeStores.length,
      stores_published: publishedStores.length,
      orders_total: state.orders.length,
      gross_revenue_aoa: Math.round(grossRevenue),
      products_total: state.products.length,
    },
    stores: state.myshopStores,
    recent_orders: state.orders.slice(0, 6).map((o) => ({
      id: o.id,
      display_id: o.display_id,
      email: o.email,
      currency_code: o.currency_code,
      total: o.total,
      status: o.status,
      payment_status: o.payment_status,
      created_at: o.created_at,
    })),
    storage: {
      provider: "sandbox_local",
      configured: true,
      bucket: "myshop-media-preview",
      endpoint: null,
    },
    checklist: [
      {
        id: "add-product",
        label: "Adicione algo para vender",
        done: state.products.length > 0,
        detail:
          "Basta um título, um preço em Kz e uma foto para começar a vender no catálogo.",
        href: "/produtos/novo",
      },
      {
        id: "configure-regions",
        label: "Configure mercados e moedas",
        done: state.regions.length > 0,
        detail:
          "Defina regiões de envio, taxas de IVA e moedas suportadas (AOA, EUR, USD).",
        href: "/mercados",
      },
      {
        id: "configure-payments",
        label: "Configure os pagamentos",
        done: state.integrations.some((i) => i.id === "appypay" && i.configured),
        detail:
          "Ative Multicaixa Express (AppyPay) ou pagamento por referência para os clientes.",
        href: "/configuracoes/pagamentos",
      },
    ],
  }
}
