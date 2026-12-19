import type { ThemeSettingsShape } from "./design-tokens"
import type { SandboxDataset } from "./types"

const STORAGE_KEY = "myshop_native_admin_sandbox_v1"
const SANDBOX_EVENT = "myshop:sandbox-mode-change"

let runtimeFallbackActive = false

export function isSandboxFallbackActive(): boolean {
  return runtimeFallbackActive
}

export function markSandboxFallbackActive(active: boolean) {
  if (runtimeFallbackActive !== active) {
    runtimeFallbackActive = active
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent(SANDBOX_EVENT, { detail: { active } })
      )
    }
  }
}

export function subscribeSandboxMode(cb: (active: boolean) => void): () => void {
  if (typeof window === "undefined") return () => {}
  const handler = (event: Event) => {
    const custom = event as CustomEvent<{ active: boolean }>
    cb(Boolean(custom.detail?.active))
  }
  window.addEventListener(SANDBOX_EVENT, handler)
  return () => window.removeEventListener(SANDBOX_EVENT, handler)
}

function defaultSettings(): ThemeSettingsShape {
  return {
    brand: {
      store_name: "Atelier Luanda",
      tagline: "Moda e artesanato contemporâneo em Luanda",
    },
    tokens: {
      bg_canvas: "#FAFAFA",
      bg_surface: "#FFFFFF",
      bg_subtle: "#F4F4F5",
      border_subtle: "#E4E4E7",
      fg_primary: "#18181B",
      fg_muted: "#52525B",
      accent_primary: "#1A1A1A",
      accent_hover: "#303030",
      accent_soft: "#EBEBEB",
      accent_foreground: "#FFFFFF",
      announcement_bg: "#1A1A1A",
      announcement_fg: "#FFFFFF",
      border_radius_px: 10,
      font_pair: "plus-jakarta-dm",
    },
    announcement: {
      enabled: true,
      text: "Entregas express em Luanda · Pagamento Multicaixa Express",
      badge: "AOA",
    },
    header: {
      nav_links: [
        { label: "Catálogo", href: "/store" },
        { label: "Coleções", href: "/collections" },
      ],
      show_search: true,
    },
    hero: {
      eyebrow: "Coleção Angola 2026",
      headline: "Peças essenciais com acabamento artesanal",
      subheadline: "Pagamentos em Kwanza via AppyPay e entregas rápidas.",
      cta_label: "Explorar catálogo",
      cta_href: "/store",
      image_url: "",
      layout_variant: "ribbon_card",
    },
    editorial: {
      title: "Produção local e curadoria rigorosa",
      body: "Desenvolvido para marcas independentes em Angola.",
      image_url: "",
    },
    footer: {
      show_mindshop_signature: true,
      copyright_owner: "Atelier Luanda",
    },
  }
}

export function createInitialSandboxData(): SandboxDataset {
  const now = new Date()
  const dayAgo = new Date(now.getTime() - 86_400_000).toISOString()
  const twoDaysAgo = new Date(now.getTime() - 2 * 86_400_000).toISOString()
  const threeDaysAgo = new Date(now.getTime() - 3 * 86_400_000).toISOString()
  const weekAgo = new Date(now.getTime() - 7 * 86_400_000).toISOString()
  const settings = defaultSettings()

  return {
    stores: [
      {
        id: "store_luanda_atelier",
        name: "Atelier Luanda",
        slug: "atelier-luanda",
        status: "active",
        primary_domain: "atelier-luanda.myshop.ao",
        sales_channel_id: "sc_online",
        default_country_code: "ao",
        installation: {
          id: "inst_01",
          theme_id: "horizon-minimal",
          theme_version: "1.4.0",
          published_revision: 4,
          settings_json: settings,
          draft_settings_json: settings,
          sections_json: [],
          draft_sections_json: [],
          validation_report: {
            is_valid: true,
            score: 100,
            checks: [],
            errors: [],
          },
        },
        publications: [
          {
            id: "pub_01",
            publication_number: 4,
            theme_id: "horizon-minimal",
            theme_version: "1.4.0",
            published_by: "admin@myshop.ao",
            published_at: dayAgo,
          },
        ],
      },
      {
        id: "store_benguela_casa",
        name: "Casa Benguela",
        slug: "casa-benguela",
        status: "active",
        primary_domain: "casabenguela.myshop.ao",
        sales_channel_id: "sc_online",
        default_country_code: "ao",
        installation: null,
        publications: [],
      },
    ],
    products: [
      {
        id: "prod_01",
        title: "Camisa de Linho Luanda",
        handle: "camisa-linho-luanda",
        description: "Linho leve respirável cortado para o clima tropical.",
        status: "published",
        thumbnail: null,
        vendor: "Atelier Luanda",
        product_type: "Vestuário",
        collection_id: "col_verao",
        collection_title: "Coleção Luanda",
        tags: ["linho", "angola", "premium"],
        price_aoa: 28500,
        compare_at_aoa: 34000,
        cost_aoa: 14000,
        sku: "LU-CAM-001",
        inventory_quantity: 42,
        weight_grams: 320,
        sales_channels: ["Loja Virtual", "Catálogo WhatsApp"],
        variants_count: 3,
        updated_at: dayAgo,
      },
      {
        id: "prod_02",
        title: "Saco Tote Samakaka Premium",
        handle: "saco-tote-samakaka",
        description: "Tecido tradicional samakaka com alças reforçadas.",
        status: "published",
        thumbnail: null,
        vendor: "Kwanza Craft",
        product_type: "Acessórios",
        collection_id: "col_artesanato",
        collection_title: "Artesanato Urbano",
        tags: ["samakaka", "tote"],
        price_aoa: 19500,
        compare_at_aoa: null,
        cost_aoa: 9500,
        sku: "KC-TOT-014",
        inventory_quantity: 19,
        weight_grams: 450,
        sales_channels: ["Loja Virtual"],
        variants_count: 2,
        updated_at: twoDaysAgo,
      },
      {
        id: "prod_03",
        title: "Café Especial Huambo 250g",
        handle: "cafe-especial-huambo",
        description: "Torra média artesanal das terras altas do Huambo.",
        status: "published",
        thumbnail: null,
        vendor: "Planalto Roasters",
        product_type: "Mercearia",
        collection_id: "col_gourmet",
        collection_title: "Sabores de Angola",
        tags: ["cafe", "huambo"],
        price_aoa: 9800,
        compare_at_aoa: 12000,
        cost_aoa: 4800,
        sku: "PR-CAF-250",
        inventory_quantity: 86,
        weight_grams: 250,
        sales_channels: ["Loja Virtual", "Catálogo WhatsApp"],
        variants_count: 1,
        updated_at: threeDaysAgo,
      },
      {
        id: "prod_04",
        title: "Sandália Couro Benguela",
        handle: "sandalia-couro-benguela",
        description: "Couro natural cosido à mão com sola ergonómica.",
        status: "draft",
        thumbnail: null,
        vendor: "Costa Bela",
        product_type: "Calçado",
        collection_id: "col_verao",
        collection_title: "Coleção Luanda",
        tags: ["couro", "benguela"],
        price_aoa: 34000,
        compare_at_aoa: null,
        cost_aoa: 17500,
        sku: "CB-SAN-009",
        inventory_quantity: 8,
        weight_grams: 680,
        sales_channels: ["Loja Virtual"],
        variants_count: 4,
        updated_at: weekAgo,
      },
    ],
    collections: [
      {
        id: "col_verao",
        title: "Coleção Luanda",
        handle: "colecao-luanda",
        products_count: 2,
        updated_at: dayAgo,
      },
      {
        id: "col_artesanato",
        title: "Artesanato Urbano",
        handle: "artesanato-urbano",
        products_count: 1,
        updated_at: twoDaysAgo,
      },
      {
        id: "col_gourmet",
        title: "Sabores de Angola",
        handle: "sabores-de-angola",
        products_count: 1,
        updated_at: threeDaysAgo,
      },
    ],
    inventory: [
      {
        id: "inv_01",
        sku: "LU-CAM-001",
        product_title: "Camisa de Linho Luanda",
        variant_title: "Bege / M",
        location_name: "Armazém Talatona",
        committed: 4,
        available: 38,
        incoming: 15,
        on_hand: 42,
        updated_at: dayAgo,
      },
      {
        id: "inv_02",
        sku: "KC-TOT-014",
        product_title: "Saco Tote Samakaka Premium",
        variant_title: "Terracota",
        location_name: "Armazém Talatona",
        committed: 2,
        available: 17,
        incoming: 0,
        on_hand: 19,
        updated_at: twoDaysAgo,
      },
      {
        id: "inv_03",
        sku: "PR-CAF-250",
        product_title: "Café Especial Huambo 250g",
        variant_title: "Grão Inteiro",
        location_name: "Centro Logístico Viana",
        committed: 6,
        available: 80,
        incoming: 40,
        on_hand: 86,
        updated_at: threeDaysAgo,
      },
      {
        id: "inv_04",
        sku: "CB-SAN-009",
        product_title: "Sandália Couro Benguela",
        variant_title: "Castanho / 41",
        location_name: "Loja Benguela Centro",
        committed: 1,
        available: 7,
        incoming: 10,
        on_hand: 8,
        updated_at: weekAgo,
      },
    ],
    orders: [
      {
        id: "order_1048",
        display_id: 1048,
        email: "mariana.silva@exemplo.ao",
        customer_name: "Mariana Silva",
        currency_code: "aoa",
        total: 67500,
        status: "completed",
        payment_status: "captured",
        fulfillment_status: "fulfilled",
        payment_method: "Multicaixa Express (AppyPay)",
        created_at: now.toISOString(),
        items_count: 2,
        shipping_phone: "+244 923 410 882",
        shipping_city: "Luanda · Talatona",
      },
      {
        id: "order_1047",
        display_id: 1047,
        email: "joao.tavares@exemplo.ao",
        customer_name: "João Tavares",
        currency_code: "aoa",
        total: 39000,
        status: "pending",
        payment_status: "awaiting",
        fulfillment_status: "not_fulfilled",
        payment_method: "Referência Multicaixa",
        created_at: dayAgo,
        items_count: 1,
        shipping_phone: "+244 924 190 331",
        shipping_city: "Luanda · Miramar",
      },
      {
        id: "order_1046",
        display_id: 1046,
        email: "celeste.kiala@exemplo.ao",
        customer_name: "Celeste Kiala",
        currency_code: "aoa",
        total: 53500,
        status: "completed",
        payment_status: "captured",
        fulfillment_status: "shipped",
        payment_method: "Multicaixa Express (AppyPay)",
        created_at: twoDaysAgo,
        items_count: 3,
        shipping_phone: "+244 931 552 104",
        shipping_city: "Benguela",
      },
      {
        id: "order_1045",
        display_id: 1045,
        email: "helder.mateus@exemplo.ao",
        customer_name: "Hélder Mateus",
        currency_code: "aoa",
        total: 28500,
        status: "canceled",
        payment_status: "canceled",
        fulfillment_status: "not_fulfilled",
        payment_method: "Referência Multicaixa",
        created_at: threeDaysAgo,
        items_count: 1,
        shipping_phone: "+244 912 778 220",
        shipping_city: "Lubango",
      },
    ],
    draftOrders: [
      {
        id: "dorder_204",
        display_id: 204,
        customer_name: "Banco Sol Empresas",
        customer_email: "compras@bancosol.ao",
        status: "open",
        total_aoa: 285000,
        items_count: 10,
        created_at: dayAgo,
        notes: "Encomenda corporativa para entrega em Talatona",
      },
      {
        id: "dorder_203",
        display_id: 203,
        customer_name: "Patrícia Domingos",
        customer_email: "patricia.d@exemplo.ao",
        status: "completed",
        total_aoa: 48000,
        items_count: 2,
        created_at: threeDaysAgo,
        notes: "Fatura enviada via WhatsApp",
      },
    ],
    customers: [
      {
        id: "cus_01",
        first_name: "Mariana",
        last_name: "Silva",
        email: "mariana.silva@exemplo.ao",
        phone: "+244 923 410 882",
        city: "Luanda",
        orders_count: 6,
        total_spent_aoa: 214500,
        accepts_marketing: true,
        has_account: true,
        created_at: weekAgo,
      },
      {
        id: "cus_02",
        first_name: "João",
        last_name: "Tavares",
        email: "joao.tavares@exemplo.ao",
        phone: "+244 924 190 331",
        city: "Luanda",
        orders_count: 3,
        total_spent_aoa: 98000,
        accepts_marketing: false,
        has_account: true,
        created_at: threeDaysAgo,
      },
      {
        id: "cus_03",
        first_name: "Celeste",
        last_name: "Kiala",
        email: "celeste.kiala@exemplo.ao",
        phone: "+244 931 552 104",
        city: "Benguela",
        orders_count: 4,
        total_spent_aoa: 152000,
        accepts_marketing: true,
        has_account: true,
        created_at: twoDaysAgo,
      },
    ],
    promotions: [
      {
        id: "promo_01",
        code: "BEMVINDO15",
        title: "Boas-vindas Angola 15%",
        type: "amount_off_order",
        value_type: "percentage",
        value: 15,
        status: "active",
        usage_count: 28,
        usage_limit: 100,
        starts_at: weekAgo,
        ends_at: null,
        min_order_aoa: 15000,
      },
      {
        id: "promo_02",
        code: "LUANDAGRATIS",
        title: "Frete grátis Luanda",
        type: "free_shipping",
        value_type: "percentage",
        value: 100,
        status: "active",
        usage_count: 14,
        usage_limit: null,
        starts_at: threeDaysAgo,
        ends_at: null,
        min_order_aoa: 35000,
      },
    ],
    regions: [
      {
        id: "reg_ao",
        name: "Angola (Principal)",
        currency_code: "AOA",
        countries: ["AO"],
        tax_rate: 14,
        automatic_taxes: true,
        payment_providers: ["AppyPay Multicaixa Express", "Referência Multicaixa"],
        status: "active",
      },
      {
        id: "reg_eu",
        name: "Europa & Diáspora",
        currency_code: "EUR",
        countries: ["PT", "FR", "ES"],
        tax_rate: 23,
        automatic_taxes: true,
        payment_providers: ["Cartão Internacional"],
        status: "active",
      },
    ],
    salesChannels: [
      {
        id: "sc_online",
        name: "Loja Virtual",
        description: "Storefront Next.js multi-tenant com checkout AOA",
        is_disabled: false,
        products_count: 4,
      },
      {
        id: "sc_whatsapp",
        name: "Catálogo WhatsApp Business",
        description: "Partilha direta de produtos e referências Multicaixa",
        is_disabled: false,
        products_count: 2,
      },
    ],
    priceLists: [
      {
        id: "pl_vip",
        title: "Campanha Luanda VIP",
        description: "Preços promocionais para clientes registados em Luanda",
        type: "sale",
        status: "active",
        currency_code: "AOA",
        prices_count: 12,
        starts_at: weekAgo,
      },
      {
        id: "pl_b2b",
        title: "Tabela Revenda B2B",
        description: "Descontos por volume para parceiros comerciais",
        type: "override",
        status: "draft",
        currency_code: "AOA",
        prices_count: 8,
        starts_at: null,
      },
    ],
  }
}

export function loadSandboxData(): SandboxDataset {
  if (typeof window === "undefined") {
    return createInitialSandboxData()
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      const initial = createInitialSandboxData()
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(initial))
      return initial
    }
    const parsed = JSON.parse(raw) as Partial<SandboxDataset>
    const fallback = createInitialSandboxData()
    return {
      ...fallback,
      ...parsed,
    }
  } catch {
    return createInitialSandboxData()
  }
}

export function saveSandboxData(next: SandboxDataset): void {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function resetSandboxData(): SandboxDataset {
  const initial = createInitialSandboxData()
  saveSandboxData(initial)
  return initial
}
