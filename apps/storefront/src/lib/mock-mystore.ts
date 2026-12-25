import { HttpTypes } from "@medusajs/types"
import type {
  AdminMyshopStoreDTO,
  AdminPublicationDTO,
  AdminThemeReleaseDTO,
} from "@lib/data/themes"
import {
  DEFAULT_SECTIONS,
  SectionInstance,
  ThemeSettings,
} from "@lib/theme-engine/contracts"
import { OBSIDIAN_NOIR_DEFAULT_SETTINGS } from "@lib/theme-engine/themes/obsidian-noir"
import { SKY_BLUE_DEFAULT_SETTINGS } from "@lib/theme-engine/themes/sky-blue"
import { SLATE_MINIMAL_DEFAULT_SETTINGS } from "@lib/theme-engine/themes/slate-minimal"
import { getRegisteredTheme, THEME_REGISTRY } from "@lib/theme-engine/registry"
import { validateMindshopTheme } from "@lib/theme-engine/validator"
import {
  findDuplicateStoreName,
  isReservedTenantSlug,
  normalizeTenantSlug,
  validateExplicitStoreSlug,
} from "@lib/tenant"

export const MOCK_DEFAULT_POLICIES = {
  return_window_days: 30,
  free_returns: false,
  shipping_rate: 10,
  handling_days_min: 0,
  handling_days_max: 1,
  transit_days_min: 2,
  transit_days_max: 3,
}

export const MOCK_REGIONS: HttpTypes.StoreRegion[] = [
  {
    id: "reg_europe",
    name: "Europe",
    currency_code: "eur",
    automatic_taxes: true,
    countries: [
      { id: "c_ao", iso_2: "dk", iso_3: "dnk", num_code: "208", name: "DENMARK", display_name: "Denmark" },
      { id: "c_gb", iso_2: "gb", iso_3: "gbr", num_code: "826", name: "UNITED KINGDOM", display_name: "United Kingdom" },
      { id: "c_de", iso_2: "de", iso_3: "deu", num_code: "276", name: "GERMANY", display_name: "Germany" },
      { id: "c_se", iso_2: "se", iso_3: "swe", num_code: "752", name: "SWEDEN", display_name: "Sweden" },
      { id: "c_fr", iso_2: "fr", iso_3: "fra", num_code: "250", name: "FRANCE", display_name: "France" },
      { id: "c_es", iso_2: "es", iso_3: "esp", num_code: "724", name: "SPAIN", display_name: "Spain" },
      { id: "c_it", iso_2: "it", iso_3: "ita", num_code: "380", name: "ITALY", display_name: "Italy" },
    ],
    payment_providers: [
      { id: "pp_appypay-gpo_appypay", is_enabled: true },
      { id: "pp_appypay-ref_appypay", is_enabled: true },
      { id: "pp_system_default", is_enabled: true },
    ],
    metadata: MOCK_DEFAULT_POLICIES,
  } as unknown as HttpTypes.StoreRegion,
  {
    id: "reg_us",
    name: "North America",
    currency_code: "usd",
    automatic_taxes: true,
    countries: [
      { id: "c_us", iso_2: "us", iso_3: "usa", num_code: "840", name: "UNITED STATES", display_name: "United States" },
    ],
    payment_providers: [
      { id: "pp_appypay-gpo_appypay", is_enabled: true },
      { id: "pp_appypay-ref_appypay", is_enabled: true },
      { id: "pp_system_default", is_enabled: true },
    ],
    metadata: { ...MOCK_DEFAULT_POLICIES, free_returns: true },
  } as unknown as HttpTypes.StoreRegion,
]

export const MOCK_COLLECTIONS: HttpTypes.StoreCollection[] = [
  {
    id: "pcol_basics",
    title: "Everyday Basics",
    handle: "everyday-basics",
    created_at: "2026-01-03T00:00:00.000Z",
    updated_at: "2026-01-03T00:00:00.000Z",
    products: [],
  } as unknown as HttpTypes.StoreCollection,
  {
    id: "pcol_summer",
    title: "Summer Essentials",
    handle: "summer-essentials",
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
    products: [],
  } as unknown as HttpTypes.StoreCollection,
  {
    id: "pcol_winter",
    title: "Winter Layers",
    handle: "winter-layers",
    created_at: "2026-01-02T00:00:00.000Z",
    updated_at: "2026-01-02T00:00:00.000Z",
    products: [],
  } as unknown as HttpTypes.StoreCollection,
]

export const MOCK_CATEGORIES: HttpTypes.StoreProductCategory[] = [
  {
    id: "pcat_shirts",
    name: "Shirts",
    handle: "shirts",
    description: "Everyday cotton tees and tops.",
    parent_category_id: null,
    category_children: [],
    products: [],
  } as unknown as HttpTypes.StoreProductCategory,
  {
    id: "pcat_sweatshirts",
    name: "Sweatshirts",
    handle: "sweatshirts",
    description: "Heavyweight fleece sweatshirts.",
    parent_category_id: null,
    category_children: [],
    products: [],
  } as unknown as HttpTypes.StoreProductCategory,
  {
    id: "pcat_pants",
    name: "Pants",
    handle: "pants",
    description: "Relaxed joggers and sweatpants.",
    parent_category_id: null,
    category_children: [],
    products: [],
  } as unknown as HttpTypes.StoreProductCategory,
  {
    id: "pcat_merch",
    name: "Merch",
    handle: "merch",
    description: "Signature accessories and shorts.",
    parent_category_id: null,
    category_children: [],
    products: [],
  } as unknown as HttpTypes.StoreProductCategory,
]

type SeedProductInput = {
  id: string
  title: string
  handle: string
  description: string
  thumbnail: string
  images: string[]
  collectionId: string
  categoryId: string
  eurPrice: number
  usdPrice: number
  sizes?: string[]
  colors?: string[]
  weight?: number
  createdAt: string
}

const SEED_PRODUCTS: SeedProductInput[] = [
  {
    id: "prod_tshirt",
    title: "MyStore T-Shirt",
    handle: "t-shirt",
    description:
      "Reimagine the feeling of a classic T-shirt. With our cotton T-shirts, everyday essentials no longer have to be ordinary.",
    thumbnail:
      "https://medusa-public-images.s3.eu-west-1.amazonaws.com/tee-black-front.png",
    images: [
      "https://medusa-public-images.s3.eu-west-1.amazonaws.com/tee-black-front.png",
      "https://medusa-public-images.s3.eu-west-1.amazonaws.com/tee-black-back.png",
      "https://medusa-public-images.s3.eu-west-1.amazonaws.com/tee-white-front.png",
      "https://medusa-public-images.s3.eu-west-1.amazonaws.com/tee-white-back.png",
    ],
    collectionId: "pcol_basics",
    categoryId: "pcat_shirts",
    eurPrice: 10,
    usdPrice: 15,
    sizes: ["S", "M", "L", "XL"],
    colors: ["Black", "White"],
    weight: 400,
    createdAt: "2026-01-10T00:00:00.000Z",
  },
  {
    id: "prod_sweatshirt",
    title: "MyStore Sweatshirt",
    handle: "sweatshirt",
    description:
      "Reimagine the feeling of a classic sweatshirt. With our cotton sweatshirt, everyday essentials no longer have to be ordinary.",
    thumbnail:
      "https://medusa-public-images.s3.eu-west-1.amazonaws.com/sweatshirt-vintage-front.png",
    images: [
      "https://medusa-public-images.s3.eu-west-1.amazonaws.com/sweatshirt-vintage-front.png",
      "https://medusa-public-images.s3.eu-west-1.amazonaws.com/sweatshirt-vintage-back.png",
    ],
    collectionId: "pcol_winter",
    categoryId: "pcat_sweatshirts",
    eurPrice: 24,
    usdPrice: 28,
    sizes: ["S", "M", "L", "XL"],
    weight: 520,
    createdAt: "2026-01-09T00:00:00.000Z",
  },
  {
    id: "prod_sweatpants",
    title: "MyStore Sweatpants",
    handle: "sweatpants",
    description:
      "Reimagine the feeling of classic sweatpants. With our cotton sweatpants, everyday essentials no longer have to be ordinary.",
    thumbnail:
      "https://medusa-public-images.s3.eu-west-1.amazonaws.com/sweatpants-gray-front.png",
    images: [
      "https://medusa-public-images.s3.eu-west-1.amazonaws.com/sweatpants-gray-front.png",
      "https://medusa-public-images.s3.eu-west-1.amazonaws.com/sweatpants-gray-back.png",
    ],
    collectionId: "pcol_winter",
    categoryId: "pcat_pants",
    eurPrice: 22,
    usdPrice: 26,
    sizes: ["S", "M", "L", "XL"],
    weight: 480,
    createdAt: "2026-01-08T00:00:00.000Z",
  },
  {
    id: "prod_shorts",
    title: "MyStore Shorts",
    handle: "shorts",
    description:
      "Reimagine the feeling of classic shorts. With our cotton shorts, everyday essentials no longer have to be ordinary.",
    thumbnail:
      "https://medusa-public-images.s3.eu-west-1.amazonaws.com/shorts-vintage-front.png",
    images: [
      "https://medusa-public-images.s3.eu-west-1.amazonaws.com/shorts-vintage-front.png",
      "https://medusa-public-images.s3.eu-west-1.amazonaws.com/shorts-vintage-back.png",
    ],
    collectionId: "pcol_summer",
    categoryId: "pcat_merch",
    eurPrice: 18,
    usdPrice: 20,
    sizes: ["S", "M", "L", "XL"],
    weight: 320,
    createdAt: "2026-01-07T00:00:00.000Z",
  },
  {
    id: "prod_mug",
    title: "MyStore Coffee Mug",
    handle: "coffee-mug",
    description:
      "Ceramic studio coffee mug finished in matte charcoal with subtle embossed branding.",
    thumbnail:
      "https://medusa-public-images.s3.eu-west-1.amazonaws.com/coffee-mug.png",
    images: [
      "https://medusa-public-images.s3.eu-west-1.amazonaws.com/coffee-mug.png",
    ],
    collectionId: "pcol_basics",
    categoryId: "pcat_merch",
    eurPrice: 14,
    usdPrice: 16,
    sizes: ["One Size"],
    weight: 350,
    createdAt: "2026-01-06T00:00:00.000Z",
  },
  {
    id: "prod_white_tee",
    title: "Essential White Tee",
    handle: "essential-white-tee",
    description:
      "Heavyweight combed organic cotton t-shirt with a relaxed boxy silhouette.",
    thumbnail:
      "https://medusa-public-images.s3.eu-west-1.amazonaws.com/tee-white-front.png",
    images: [
      "https://medusa-public-images.s3.eu-west-1.amazonaws.com/tee-white-front.png",
      "https://medusa-public-images.s3.eu-west-1.amazonaws.com/tee-white-back.png",
    ],
    collectionId: "pcol_summer",
    categoryId: "pcat_shirts",
    eurPrice: 16,
    usdPrice: 19,
    sizes: ["S", "M", "L", "XL"],
    weight: 390,
    createdAt: "2026-01-05T00:00:00.000Z",
  },
  {
    id: "prod_studio_hoodie",
    title: "Essential Studio Fleece",
    handle: "essential-studio-fleece",
    description:
      "Relaxed brushed cotton pullover engineered for daily comfort and clean layering.",
    thumbnail:
      "https://medusa-public-images.s3.eu-west-1.amazonaws.com/sweatshirt-vintage-front.png",
    images: [
      "https://medusa-public-images.s3.eu-west-1.amazonaws.com/sweatshirt-vintage-front.png",
      "https://medusa-public-images.s3.eu-west-1.amazonaws.com/sweatshirt-vintage-back.png",
    ],
    collectionId: "pcol_basics",
    categoryId: "pcat_sweatshirts",
    eurPrice: 28,
    usdPrice: 32,
    sizes: ["S", "M", "L", "XL"],
    weight: 540,
    createdAt: "2026-01-04T00:00:00.000Z",
  },
]

function buildProduct(
  seed: SeedProductInput,
  region?: HttpTypes.StoreRegion
): HttpTypes.StoreProduct {
  const currency = region?.currency_code || "eur"
  const priceAmount = currency === "usd" ? seed.usdPrice : seed.eurPrice

  const sizeOptionId = `${seed.id}_opt_size`
  const colorOptionId = `${seed.id}_opt_color`
  const sizes = seed.sizes ?? ["S", "M", "L"]
  const colors = seed.colors

  const options: HttpTypes.StoreProductOption[] = [
    {
      id: sizeOptionId,
      title: "Size",
      product_id: seed.id,
      values: sizes.map((v) => ({
        id: `${sizeOptionId}_${v.toLowerCase().replace(/\s+/g, "_")}`,
        value: v,
        option_id: sizeOptionId,
      })),
    } as unknown as HttpTypes.StoreProductOption,
  ]

  if (colors?.length) {
    options.push({
      id: colorOptionId,
      title: "Color",
      product_id: seed.id,
      values: colors.map((v) => ({
        id: `${colorOptionId}_${v.toLowerCase().replace(/\s+/g, "_")}`,
        value: v,
        option_id: colorOptionId,
      })),
    } as unknown as HttpTypes.StoreProductOption)
  }

  const variants: HttpTypes.StoreProductVariant[] = []
  for (const size of sizes) {
    if (colors?.length) {
      for (const color of colors) {
        const varId = `${seed.id}_var_${size}_${color}`.toLowerCase()
        variants.push({
          id: varId,
          title: `${size} / ${color}`,
          sku: `${seed.handle.toUpperCase()}-${size}-${color.toUpperCase()}`,
          manage_inventory: true,
          allow_backorder: false,
          inventory_quantity: 25,
          product_id: seed.id,
          options: [
            {
              id: `${varId}_size`,
              value: size,
              option_id: sizeOptionId,
            },
            {
              id: `${varId}_color`,
              value: color,
              option_id: colorOptionId,
            },
          ],
          calculated_price: {
            calculated_amount: priceAmount,
            original_amount: priceAmount,
            currency_code: currency,
            calculated_price: {
              price_list_type: "default",
            },
          },
          images: seed.images.map((url, idx) => ({ id: `${varId}_img_${idx}`, url })),
        } as unknown as HttpTypes.StoreProductVariant)
      }
    } else {
      const varId = `${seed.id}_var_${size.replace(/\s+/g, "_")}`.toLowerCase()
      variants.push({
        id: varId,
        title: size,
        sku: `${seed.handle.toUpperCase()}-${size.toUpperCase().replace(/\s+/g, "-")}`,
        manage_inventory: true,
        allow_backorder: false,
        inventory_quantity: 25,
        product_id: seed.id,
        options: [
          {
            id: `${varId}_size`,
            value: size,
            option_id: sizeOptionId,
          },
        ],
        calculated_price: {
          calculated_amount: priceAmount,
          original_amount: priceAmount,
          currency_code: currency,
          calculated_price: {
            price_list_type: "default",
          },
        },
        images: seed.images.map((url, idx) => ({ id: `${varId}_img_${idx}`, url })),
      } as unknown as HttpTypes.StoreProductVariant)
    }
  }

  const collection = MOCK_COLLECTIONS.find((c) => c.id === seed.collectionId)
  const category = MOCK_CATEGORIES.find((c) => c.id === seed.categoryId)

  return {
    id: seed.id,
    title: seed.title,
    handle: seed.handle,
    description: seed.description,
    thumbnail: seed.thumbnail,
    images: seed.images.map((url, idx) => ({
      id: `${seed.id}_img_${idx}`,
      url,
    })),
    weight: seed.weight ?? 400,
    material: "100% Organic Cotton",
    collection_id: seed.collectionId,
    collection,
    categories: category ? [category] : [],
    options,
    variants,
    created_at: seed.createdAt,
    updated_at: seed.createdAt,
  } as unknown as HttpTypes.StoreProduct
}

export const MOCK_SHIPPING_OPTIONS: HttpTypes.StoreCartShippingOption[] = [
  {
    id: "so_standard",
    name: "Standard Shipping",
    price_type: "flat",
    amount: 10,
    service_zone_id: "sz_europe",
    shipping_profile_id: "sp_default",
    type: {
      id: "sot_standard",
      label: "Standard",
      description: "Ship in 2-3 days.",
      code: "standard",
    },
    prices: [
      { id: "sop_std_eur", currency_code: "eur", amount: 10 },
      { id: "sop_std_usd", currency_code: "usd", amount: 10 },
    ],
  } as unknown as HttpTypes.StoreCartShippingOption,
  {
    id: "so_express",
    name: "Express Shipping",
    price_type: "flat",
    amount: 20,
    service_zone_id: "sz_europe",
    shipping_profile_id: "sp_default",
    type: {
      id: "sot_express",
      label: "Express",
      description: "Ship in 24 hours.",
      code: "express",
    },
    prices: [
      { id: "sop_exp_eur", currency_code: "eur", amount: 20 },
      { id: "sop_exp_usd", currency_code: "usd", amount: 20 },
    ],
  } as unknown as HttpTypes.StoreCartShippingOption,
]

type MockStoreState = {
  carts: Map<string, HttpTypes.StoreCart>
  customers: Map<string, HttpTypes.StoreCustomer & { password?: string }>
  orders: Map<string, HttpTypes.StoreOrder>
  wishlists: Map<string, string[]>
  orderCounter: number
  myshopStores: AdminMyshopStoreDTO[]
}

function buildSeedMyshopStores(): AdminMyshopStoreDTO[] {
  const obsidianSettings: ThemeSettings = structuredClone(
    OBSIDIAN_NOIR_DEFAULT_SETTINGS
  )
  const skySettings: ThemeSettings = structuredClone(SKY_BLUE_DEFAULT_SETTINGS)
  const slateSettings: ThemeSettings = structuredClone(
    SLATE_MINIMAL_DEFAULT_SETTINGS
  )
  const sections: SectionInstance[] = structuredClone(DEFAULT_SECTIONS)

  const obsidianReport = validateMindshopTheme(obsidianSettings, sections).report
  const skyReport = validateMindshopTheme(skySettings, sections).report
  const slateReport = validateMindshopTheme(slateSettings, sections).report

  return [
    {
      id: "mstore_flagship",
      name: "Flagship Store",
      slug: "flagship-store",
      status: "active",
      primary_domain: "flagship-store.myshop.local",
      sales_channel_id: "sc_flagship",
      installation: {
        id: "tinst_flagship",
        theme_id: "obsidian-noir",
        theme_version: "1.0.0",
        published_revision: 1,
        settings_json: obsidianSettings,
        draft_settings_json: structuredClone(obsidianSettings),
        sections_json: structuredClone(sections),
        draft_sections_json: structuredClone(sections),
        validation_report: obsidianReport,
      },
      publications: [
        {
          id: "tpub_flagship_1",
          publication_number: 1,
          theme_id: "obsidian-noir",
          theme_version: "1.0.0",
          settings_snapshot: structuredClone(obsidianSettings),
          sections_snapshot: structuredClone(sections),
          validation_report: obsidianReport,
          published_by: "system-seed",
          published_at: "2026-02-01T09:55:00.000Z",
        },
      ],
    },
    {
      id: "mstore_aurora",
      name: "Aurora Cove",
      slug: "aurora-cove",
      status: "active",
      primary_domain: "aurora-cove.mystore.local",
      sales_channel_id: "sc_aurora",
      installation: {
        id: "tinst_aurora",
        theme_id: "sky-blue",
        theme_version: "1.0.0",
        published_revision: 1,
        settings_json: skySettings,
        draft_settings_json: structuredClone(skySettings),
        sections_json: sections,
        draft_sections_json: structuredClone(sections),
        validation_report: skyReport,
      },
      publications: [
        {
          id: "tpub_aurora_1",
          publication_number: 1,
          theme_id: "sky-blue",
          theme_version: "1.0.0",
          settings_snapshot: structuredClone(skySettings),
          sections_snapshot: structuredClone(sections),
          validation_report: skyReport,
          published_by: "system-seed",
          published_at: "2026-02-01T10:00:00.000Z",
        },
      ],
    },
    {
      id: "mstore_atelier",
      name: "Atelier Nord",
      slug: "atelier-nord",
      status: "active",
      primary_domain: "atelier-nord.mystore.local",
      sales_channel_id: "sc_atelier",
      installation: {
        id: "tinst_atelier",
        theme_id: "slate-minimal",
        theme_version: "1.0.0",
        published_revision: 1,
        settings_json: slateSettings,
        draft_settings_json: structuredClone(slateSettings),
        sections_json: structuredClone(sections),
        draft_sections_json: structuredClone(sections),
        validation_report: slateReport,
      },
      publications: [
        {
          id: "tpub_atelier_1",
          publication_number: 1,
          theme_id: "slate-minimal",
          theme_version: "1.0.0",
          settings_snapshot: structuredClone(slateSettings),
          sections_snapshot: structuredClone(sections),
          validation_report: slateReport,
          published_by: "system-seed",
          published_at: "2026-02-01T10:05:00.000Z",
        },
      ],
    },
  ]
}

const globalForMock = globalThis as unknown as {
  __mockMyStoreState?: MockStoreState
}

function getMockState(): MockStoreState {
  if (!globalForMock.__mockMyStoreState) {
    globalForMock.__mockMyStoreState = {
      carts: new Map(),
      customers: new Map(),
      orders: new Map(),
      wishlists: new Map(),
      orderCounter: 1001,
      myshopStores: buildSeedMyshopStores(),
    }
  } else {
    if (!globalForMock.__mockMyStoreState.myshopStores) {
      globalForMock.__mockMyStoreState.myshopStores = buildSeedMyshopStores()
    }
    if (!globalForMock.__mockMyStoreState.wishlists) {
      globalForMock.__mockMyStoreState.wishlists = new Map()
    }
  }
  return globalForMock.__mockMyStoreState
}

function buildMockWishlistPayload(
  state: MockStoreState,
  ownerKey: string,
  ownerType: "customer" | "guest"
) {
  const productIds = state.wishlists.get(ownerKey) ?? []
  const items = productIds.map((productId) => {
    const seed = SEED_PRODUCTS.find((p) => p.id === productId)
    return {
      id: `wli_${ownerKey}_${productId}`,
      product_id: productId,
      variant_id: null,
      metadata: null,
      product: seed
        ? {
            id: seed.id,
            title: seed.title,
            handle: seed.handle,
            thumbnail: seed.thumbnail,
            subtitle: seed.description,
          }
        : null,
    }
  })
  return {
    wishlist_id: `wl_${ownerKey}`,
    owner_type: productIds.length > 0 ? ownerType : ownerType,
    product_ids: productIds,
    items,
    count: productIds.length,
  }
}

function listMockThemeReleases(): AdminThemeReleaseDTO[] {
  return Object.values(THEME_REGISTRY).map((entry) => ({
    id: `trel_${entry.manifest.id}_${entry.manifest.version}`,
    theme_id: entry.manifest.id,
    version: entry.manifest.version,
    name: entry.manifest.name,
    description:
      entry.manifest.id === "obsidian-noir"
        ? "Tema insignia em preto profundo e branco puro com hero em largura total."
        : entry.manifest.id === "sky-blue"
          ? "Tema oficial luminoso com azul celeste e contraste WCAG AA validado."
          : "Tema arquitetonico escuro em ardosia mantendo a estrutura Mindshop.",
    engine_api_version: entry.manifest.engineApiVersion,
    release_status: "published",
    manifest: entry.manifest,
    default_settings: entry.defaultSettings,
    default_sections: entry.defaultSections,
  }))
}

function recalculateCart(cart: HttpTypes.StoreCart): HttpTypes.StoreCart {
  const items = cart.items ?? []
  const itemSubtotal = items.reduce(
    (sum, item) => sum + (item.unit_price || 0) * (item.quantity || 1),
    0
  )
  const shippingSubtotal = (cart.shipping_methods ?? []).reduce(
    (sum, sm) => sum + (sm.amount || 0),
    0
  )
  const discountSubtotal = (cart.promotions ?? []).length > 0 ? Math.round(itemSubtotal * 0.1) : 0
  const taxTotal = 0
  const total = Math.max(0, itemSubtotal + shippingSubtotal - discountSubtotal + taxTotal)

  return {
    ...cart,
    item_subtotal: itemSubtotal,
    subtotal: itemSubtotal,
    shipping_subtotal: shippingSubtotal,
    shipping_total: shippingSubtotal,
    discount_total: discountSubtotal,
    tax_total: taxTotal,
    total,
  }
}

function findVariantById(
  variantId: string,
  region?: HttpTypes.StoreRegion
): {
  product: HttpTypes.StoreProduct
  variant: HttpTypes.StoreProductVariant
} | null {
  for (const seed of SEED_PRODUCTS) {
    const product = buildProduct(seed, region)
    const variant = product.variants?.find((v) => v.id === variantId)
    if (variant) {
      return { product, variant }
    }
  }
  return null
}

function parseBody(body: unknown): Record<string, unknown> {
  if (!body) return {}
  if (typeof body === "string") {
    try {
      return JSON.parse(body) as Record<string, unknown>
    } catch {
      return {}
    }
  }
  if (typeof body === "object") {
    return body as Record<string, unknown>
  }
  return {}
}

function buildSearchHit(seed: SeedProductInput) {
  const category = MOCK_CATEGORIES.find((c) => c.id === seed.categoryId)?.name
  return {
    objectID: seed.id,
    id: seed.id,
    title: seed.title,
    description: seed.description,
    handle: seed.handle,
    thumbnail: seed.thumbnail,
    created_at: seed.createdAt,
    category: category ? [category] : [],
    option_values: seed.sizes ?? [],
    min_price_aoa: Math.round(seed.eurPrice * 950),
    max_price_aoa: Math.round(seed.eurPrice * 950),
    original_price_aoa: Math.round(seed.eurPrice * 950),
    on_sale_aoa: false,
    min_price_eur: seed.eurPrice,
    max_price_eur: seed.eurPrice,
    min_price_usd: seed.usdPrice,
    max_price_usd: seed.usdPrice,
  }
}

function runMyStoreSearchQuery(queryObj: Record<string, unknown>) {
  const filters = (queryObj.filters as Record<string, unknown>) || {}
  const pagination = (queryObj.pagination as Record<string, unknown>) || {}
  const qText = String(filters.q ?? "").trim().toLowerCase()
  const skip = Number(pagination.skip ?? 0)
  const take = Number(pagination.take ?? 12)
  const order = (pagination.order as Record<string, string>) || {}

  let docs = SEED_PRODUCTS.map(buildSearchHit)

  if (qText) {
    docs = docs.filter(
      (h) =>
        h.title.toLowerCase().includes(qText) ||
        h.description.toLowerCase().includes(qText) ||
        h.category.some((c) => c.toLowerCase().includes(qText))
    )
  }

  const matchesFilter = (
    doc: ReturnType<typeof buildSearchHit>,
    node: Record<string, unknown>
  ): boolean => {
    for (const [key, val] of Object.entries(node)) {
      if (key === "q") continue
      if (key === "$and" && Array.isArray(val)) {
        if (!val.every((sub) => matchesFilter(doc, sub as Record<string, unknown>))) {
          return false
        }
        continue
      }
      if (key === "$or" && Array.isArray(val)) {
        if (!val.some((sub) => matchesFilter(doc, sub as Record<string, unknown>))) {
          return false
        }
        continue
      }
      const docVal = (doc as Record<string, unknown>)[key]
      const cond = val as Record<string, unknown>
      if (cond && typeof cond === "object") {
        if ("$eq" in cond) {
          const ok = Array.isArray(docVal)
            ? docVal.includes(cond.$eq)
            : docVal === cond.$eq
          if (!ok) return false
        }
        if ("$in" in cond && Array.isArray(cond.$in)) {
          const ok = Array.isArray(docVal)
            ? docVal.some((v) => (cond.$in as unknown[]).includes(v))
            : (cond.$in as unknown[]).includes(docVal)
          if (!ok) return false
        }
      }
    }
    return true
  }

  docs = docs.filter((doc) => matchesFilter(doc, filters))

  const orderEntries = Object.entries(order)
  if (orderEntries.length > 0) {
    const [field, dir] = orderEntries[0]
    docs.sort((a, b) => {
      const av = (a as Record<string, unknown>)[field]
      const bv = (b as Record<string, unknown>)[field]
      if (typeof av === "number" && typeof bv === "number") {
        return dir === "DESC" ? bv - av : av - bv
      }
      return dir === "DESC"
        ? String(bv ?? "").localeCompare(String(av ?? ""))
        : String(av ?? "").localeCompare(String(bv ?? ""))
    })
  }

  const categoryCounts: Record<string, number> = {}
  const optionCounts: Record<string, number> = {}
  for (const h of SEED_PRODUCTS.map(buildSearchHit)) {
    for (const c of h.category) {
      categoryCounts[c] = (categoryCounts[c] || 0) + 1
    }
    for (const o of h.option_values) {
      optionCounts[o] = (optionCounts[o] || 0) + 1
    }
  }

  const totalCount = docs.length
  const sliced = take === 0 ? [] : docs.slice(skip, skip + take)

  return {
    hits: sliced.map((doc) => ({ id: doc.id, document: doc })),
    metadata: {
      count: totalCount,
      skip,
      take,
      query: qText,
      processing_time_ms: 1,
    },
    facets: {
      category: {
        type: "value",
        values: Object.entries(categoryCounts).map(([value, count]) => ({
          value,
          count,
        })),
      },
      option_values: {
        type: "value",
        values: Object.entries(optionCounts).map(([value, count]) => ({
          value,
          count,
        })),
      },
    },
  }
}

export function shouldUseMockMyStore(): boolean {
  if (process.env.NODE_ENV === "production") {
    return false
  }
  return (
    !process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL ||
    !process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY
  )
}

export async function mockMyStoreFetch<T>(
  input: unknown,
  init?: {
    method?: string
    query?: Record<string, unknown>
    body?: unknown
    headers?: Record<string, unknown>
  }
): Promise<T> {
  const rawUrl = typeof input === "string" ? input : String(input)
  const parsedUrl = new URL(rawUrl, "http://mock.mystore.local")
  const rawPathname = parsedUrl.pathname
  const pathname = rawPathname
    .replace("/store/myshop", "/store/mystore")
    .replace("/admin/myshop", "/admin/mystore")
  const method = (init?.method || "GET").toUpperCase()
  const query: Record<string, unknown> = { ...(init?.query ?? {}) }
  parsedUrl.searchParams.forEach((value, key) => {
    if (!(key in query)) {
      query[key] = value
    }
  })
  const body = parseBody(init?.body)
  const state = getMockState()

  const authHeader = String(
    init?.headers?.authorization || init?.headers?.Authorization || ""
  )
  const tokenEmail = authHeader.startsWith("Bearer mock_token_")
    ? decodeURIComponent(authHeader.replace("Bearer mock_token_", ""))
    : null

  // Regions
  if (pathname === "/store/regions" && method === "GET") {
    return { regions: MOCK_REGIONS } as T
  }
  if (pathname.startsWith("/store/regions/") && method === "GET") {
    const id = pathname.split("/")[3]
    const region = MOCK_REGIONS.find((r) => r.id === id) || MOCK_REGIONS[0]
    return { region } as T
  }

  // Locales
  if (pathname === "/store/locales" && method === "GET") {
    return { locales: [] } as T
  }

  // Collections
  if (pathname === "/store/collections" && method === "GET") {
    let cols = [...MOCK_COLLECTIONS]
    if (query.handle) {
      const handles = Array.isArray(query.handle) ? query.handle : [query.handle]
      cols = cols.filter((c) => handles.includes(c.handle))
    }
    return { collections: cols, count: cols.length } as T
  }
  if (pathname.startsWith("/store/collections/") && method === "GET") {
    const id = pathname.split("/")[3]
    const collection =
      MOCK_COLLECTIONS.find((c) => c.id === id) || MOCK_COLLECTIONS[0]
    return { collection } as T
  }

  // Categories
  if (pathname === "/store/product-categories" && method === "GET") {
    let cats = [...MOCK_CATEGORIES]
    if (query.handle) {
      const handles = Array.isArray(query.handle) ? query.handle : [query.handle]
      cats = cats.filter((c) => handles.includes(c.handle))
    }
    return { product_categories: cats, count: cats.length } as T
  }

  // Products
  if (pathname === "/store/products" && method === "GET") {
    const region =
      MOCK_REGIONS.find((r) => r.id === query.region_id) || MOCK_REGIONS[0]
    let products = SEED_PRODUCTS.map((p) => buildProduct(p, region))

    if (query.handle) {
      const handles = Array.isArray(query.handle) ? query.handle : [query.handle]
      products = products.filter((p) => handles.includes(p.handle))
    }
    if (query.id) {
      const ids = Array.isArray(query.id) ? query.id : [query.id]
      products = products.filter((p) => ids.includes(p.id))
    }
    if (query.collection_id) {
      const colIds = Array.isArray(query.collection_id)
        ? query.collection_id
        : [query.collection_id]
      products = products.filter((p) => colIds.includes(p.collection_id))
    }
    if (query.category_id) {
      const catIds = Array.isArray(query.category_id)
        ? query.category_id
        : [query.category_id]
      products = products.filter((p) =>
        p.categories?.some((c) => catIds.includes(c.id))
      )
    }
    if (query.q) {
      const q = String(query.q).toLowerCase()
      products = products.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          (p.description || "").toLowerCase().includes(q)
      )
    }

    const totalCount = products.length
    const offset = Number(query.offset ?? 0)
    const limit = Number(query.limit ?? 12)
    products = products.slice(offset, offset + limit)

    return { products, count: totalCount } as T
  }

  if (pathname.startsWith("/store/products/") && method === "GET") {
    const id = pathname.split("/")[3]
    const region =
      MOCK_REGIONS.find((r) => r.id === query.region_id) || MOCK_REGIONS[0]
    const seed =
      SEED_PRODUCTS.find((p) => p.id === id || p.handle === id) ||
      SEED_PRODUCTS[0]
    return { product: buildProduct(seed, region) } as T
  }

  // Product variants
  if (pathname.startsWith("/store/product-variants/") && method === "GET") {
    const variantId = pathname.split("/")[3]
    const found = findVariantById(variantId)
    return { variant: found?.variant || null } as T
  }

  // Search
  if (pathname === "/store/search") {
    if (Array.isArray(body.queries)) {
      return {
        results: (body.queries as Record<string, unknown>[]).map((q) =>
          runMyStoreSearchQuery(q)
        ),
      } as T
    }
    return runMyStoreSearchQuery(body) as T
  }

  // Shipping options
  if (pathname === "/store/shipping-options" && method === "GET") {
    return { shipping_options: MOCK_SHIPPING_OPTIONS } as T
  }
  if (
    pathname.startsWith("/store/shipping-options/") &&
    pathname.endsWith("/calculate") &&
    method === "POST"
  ) {
    const optionId = pathname.split("/")[3]
    const opt =
      MOCK_SHIPPING_OPTIONS.find((o) => o.id === optionId) ||
      MOCK_SHIPPING_OPTIONS[0]
    return { shipping_option: opt } as T
  }

  // Payment providers
  if (pathname === "/store/payment-providers" && method === "GET") {
    return {
      payment_providers: [
        { id: "pp_appypay-gpo_appypay", is_enabled: true },
        { id: "pp_appypay-ref_appypay", is_enabled: true },
        { id: "pp_system_default", is_enabled: true },
      ],
    } as T
  }

  // Carts
  if (pathname === "/store/carts" && method === "POST") {
    const region =
      MOCK_REGIONS.find((r) => r.id === body.region_id) || MOCK_REGIONS[0]
    const cartId = `cart_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
    const cart = recalculateCart({
      id: cartId,
      region_id: region.id,
      region,
      currency_code: region.currency_code,
      sales_channel_id:
        typeof body.sales_channel_id === "string"
          ? body.sales_channel_id
          : undefined,
      items: [],
      shipping_methods: [],
      promotions: [],
      metadata: {},
      created_at: new Date().toISOString(),
    } as unknown as HttpTypes.StoreCart)
    state.carts.set(cartId, cart)
    return { cart } as T
  }

  if (pathname.startsWith("/store/carts/")) {
    const parts = pathname.split("/")
    const cartId = parts[3]
    let cart = state.carts.get(cartId)
    if (!cart) {
      cart = recalculateCart({
        id: cartId,
        region_id: MOCK_REGIONS[0].id,
        region: MOCK_REGIONS[0],
        currency_code: MOCK_REGIONS[0].currency_code,
        sales_channel_id: state.myshopStores[0]?.sales_channel_id ?? undefined,
        items: [],
        shipping_methods: [],
        promotions: [],
        metadata: {},
        created_at: new Date().toISOString(),
      } as unknown as HttpTypes.StoreCart)
      state.carts.set(cartId, cart)
    }

    // GET /store/carts/:id
    if (parts.length === 4 && method === "GET") {
      return { cart } as T
    }

    // POST /store/carts/:id
    if (parts.length === 4 && method === "POST") {
      const nextRegion = body.region_id
        ? MOCK_REGIONS.find((r) => r.id === body.region_id) || cart.region
        : cart.region
      cart = recalculateCart({
        ...cart,
        ...(body as Partial<HttpTypes.StoreCart>),
        region: nextRegion,
        currency_code: nextRegion?.currency_code || cart.currency_code,
      })
      state.carts.set(cartId, cart)
      return { cart } as T
    }

    // POST /store/carts/:id/line-items
    if (parts[4] === "line-items" && parts.length === 5 && method === "POST") {
      const variantId = String(body.variant_id)
      const quantity = Number(body.quantity ?? 1)
      const found = findVariantById(variantId, cart.region)
      if (!found) {
        throw new Error(`Variant ${variantId} not found`)
      }
      const unitPrice = found.variant.calculated_price?.calculated_amount ?? 10
      const items = [...(cart.items ?? [])]
      const existingIdx = items.findIndex((i) => i.variant_id === variantId)
      if (existingIdx >= 0) {
        const existing = items[existingIdx]
        const nextQty = existing.quantity + quantity
        items[existingIdx] = {
          ...existing,
          quantity: nextQty,
          total: unitPrice * nextQty,
          original_total: unitPrice * nextQty,
          subtotal: unitPrice * nextQty,
        }
      } else {
        items.push({
          id: `li_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          title: found.product.title,
          product_title: found.product.title,
          product_handle: found.product.handle,
          thumbnail: found.product.thumbnail,
          variant_id: found.variant.id,
          variant: { ...found.variant, product: found.product },
          quantity,
          unit_price: unitPrice,
          total: unitPrice * quantity,
          original_total: unitPrice * quantity,
          subtotal: unitPrice * quantity,
          created_at: new Date().toISOString(),
        } as unknown as HttpTypes.StoreCartLineItem)
      }
      cart = recalculateCart({ ...cart, items })
      state.carts.set(cartId, cart)
      return { cart } as T
    }

    // POST /store/carts/:id/line-items/:lineId
    if (parts[4] === "line-items" && parts.length === 6 && method === "POST") {
      const lineId = parts[5]
      const quantity = Number(body.quantity ?? 1)
      const items = (cart.items ?? []).map((item) => {
        if (item.id !== lineId) return item
        const unitPrice = item.unit_price || 0
        return {
          ...item,
          quantity,
          total: unitPrice * quantity,
          original_total: unitPrice * quantity,
          subtotal: unitPrice * quantity,
        }
      })
      cart = recalculateCart({ ...cart, items })
      state.carts.set(cartId, cart)
      return { cart } as T
    }

    // DELETE /store/carts/:id/line-items/:lineId
    if (parts[4] === "line-items" && parts.length === 6 && method === "DELETE") {
      const lineId = parts[5]
      const items = (cart.items ?? []).filter((item) => item.id !== lineId)
      cart = recalculateCart({ ...cart, items })
      state.carts.set(cartId, cart)
      return { id: lineId, object: "line-item", deleted: true, parent: cart } as T
    }

    // POST /store/carts/:id/shipping-methods
    if (parts[4] === "shipping-methods" && method === "POST") {
      const optionId = String(body.option_id)
      const opt =
        MOCK_SHIPPING_OPTIONS.find((o) => o.id === optionId) ||
        MOCK_SHIPPING_OPTIONS[0]
      cart = recalculateCart({
        ...cart,
        shipping_methods: [
          {
            id: `sm_${Date.now()}`,
            shipping_option_id: opt.id,
            name: opt.name,
            amount: opt.amount ?? 10,
          } as unknown as HttpTypes.StoreCartShippingMethod,
        ],
      })
      state.carts.set(cartId, cart)
      return { cart } as T
    }

    // POST /store/carts/:id/customer
    if (parts[4] === "customer" && method === "POST") {
      return { cart } as T
    }

    // POST /store/carts/:id/complete
    if (parts[4] === "complete" && method === "POST") {
      const orderId = `order_${Date.now()}`
      const order = {
        id: orderId,
        display_id: state.orderCounter++,
        email: cart.email || "customer@example.com",
        currency_code: cart.currency_code,
        total: cart.total,
        subtotal: cart.subtotal,
        item_subtotal: cart.item_subtotal,
        shipping_subtotal: cart.shipping_subtotal,
        discount_total: cart.discount_total,
        tax_total: cart.tax_total,
        items: cart.items,
        shipping_address: cart.shipping_address,
        billing_address: cart.billing_address,
        fulfillment_status: "not_fulfilled",
        payment_status: "captured",
        payment_collections: cart.payment_collection
          ? [
              {
                ...cart.payment_collection,
                payments:
                  cart.payment_collection.payment_sessions?.map((s) => ({
                    id: `pay_${Date.now()}`,
                    provider_id: s.provider_id,
                    amount: cart.total,
                    data: s.data,
                    created_at: new Date().toISOString(),
                  })) ?? [],
              },
            ]
          : [],
        created_at: new Date().toISOString(),
      } as unknown as HttpTypes.StoreOrder
      state.orders.set(orderId, order)
      state.carts.delete(cartId)
      return { type: "order", order } as T
    }
  }

  // Payment collections & sessions
  if (pathname === "/store/payment-collections" && method === "POST") {
    const cartId = String(body.cart_id)
    const cart = state.carts.get(cartId)
    const payCol = {
      id: `paycol_${Date.now()}`,
      amount: cart?.total ?? 0,
      currency_code: cart?.currency_code ?? "eur",
      payment_sessions: [],
    } as unknown as HttpTypes.StorePaymentCollection
    if (cart) {
      cart.payment_collection = payCol
      state.carts.set(cartId, cart)
    }
    return { payment_collection: payCol } as T
  }

  if (
    pathname.startsWith("/store/payment-collections/") &&
    pathname.endsWith("/payment-sessions") &&
    method === "POST"
  ) {
    const payColId = pathname.split("/")[3]
    const providerId = String(body.provider_id || "pp_system_default")
    const sessionInputData = (body.data ?? {}) as Record<string, unknown>
    let sessionData: Record<string, unknown> = { ...sessionInputData }

    if (providerId.includes("appypay-gpo")) {
      const rawPhone = String(sessionInputData.phone_number || "923456789").replace(/\D/g, "")
      const local9 = rawPhone.length >= 9 ? rawPhone.slice(-9) : "923456789"
      sessionData = {
        ...sessionData,
        method: "GPO",
        mode: "sandbox",
        phone_masked: `${local9.slice(0, 3)} *** ${local9.slice(6)}`,
      }
    } else if (providerId.includes("appypay-ref")) {
      sessionData = {
        ...sessionData,
        method: "REF",
        mode: "sandbox",
        reference: {
          entity: "00191",
          referenceNumber: String(Math.floor(100000000 + (Date.now() % 899999999))),
          expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
        },
      }
    }

    const session = {
      id: `paysess_${Date.now()}`,
      provider_id: providerId,
      status: "pending",
      data: sessionData,
    }
    for (const [cId, cart] of state.carts.entries()) {
      if (cart.payment_collection?.id === payColId) {
        cart.payment_collection = {
          ...cart.payment_collection,
          payment_sessions: [session],
        } as unknown as HttpTypes.StorePaymentCollection
        state.carts.set(cId, cart)
        return { payment_collection: cart.payment_collection } as T
      }
    }
    return {
      payment_collection: {
        id: payColId,
        payment_sessions: [session],
      },
    } as T
  }

  // Auth
  if (pathname === "/auth/customer/emailpass/register" && method === "POST") {
    const email = String(body.email || "")
    const password = String(body.password || "")
    if (!state.customers.has(email)) {
      state.customers.set(email, {
        id: `cus_${Date.now()}`,
        email,
        password,
        first_name: "",
        last_name: "",
        phone: "",
        addresses: [],
      } as unknown as HttpTypes.StoreCustomer & { password?: string })
    }
    return { token: `mock_token_${encodeURIComponent(email)}` } as T
  }

  if (pathname === "/auth/customer/emailpass" && method === "POST") {
    const email = String(body.email || "")
    const password = String(body.password || "")
    const existing = state.customers.get(email)
    if (existing && existing.password && existing.password !== password) {
      throw new Error("Invalid email or password")
    }
    if (!existing) {
      state.customers.set(email, {
        id: `cus_${Date.now()}`,
        email,
        password,
        first_name: "Demo",
        last_name: "Customer",
        phone: "",
        addresses: [],
      } as unknown as HttpTypes.StoreCustomer & { password?: string })
    }
    return { token: `mock_token_${encodeURIComponent(email)}` } as T
  }

  if (pathname === "/auth/session" && method === "DELETE") {
    return {} as T
  }

  // Customers
  if (pathname === "/store/customers" && method === "POST") {
    const email = String(body.email || tokenEmail || "customer@example.com")
    const existing = state.customers.get(email)
    const customer = {
      ...(existing || {}),
      id: existing?.id || `cus_${Date.now()}`,
      email,
      first_name: String(body.first_name ?? existing?.first_name ?? ""),
      last_name: String(body.last_name ?? existing?.last_name ?? ""),
      phone: String(body.phone ?? existing?.phone ?? ""),
      addresses: existing?.addresses ?? [],
    } as unknown as HttpTypes.StoreCustomer
    state.customers.set(email, customer)
    return { customer } as T
  }

  if (pathname === "/store/customers/me" && method === "GET") {
    if (!tokenEmail) {
      throw new Error("Unauthorized")
    }
    const customer = state.customers.get(tokenEmail)
    if (!customer) {
      throw new Error("Unauthorized")
    }
    return { customer } as T
  }

  if (pathname === "/store/customers/me" && method === "POST") {
    if (!tokenEmail) throw new Error("Unauthorized")
    const existing = state.customers.get(tokenEmail)
    if (!existing) throw new Error("Unauthorized")
    const updated = {
      ...existing,
      ...(body as Partial<HttpTypes.StoreCustomer>),
    }
    state.customers.set(tokenEmail, updated)
    return { customer: updated } as T
  }

  if (pathname === "/store/customers/me/addresses" && method === "POST") {
    if (!tokenEmail) throw new Error("Unauthorized")
    const existing = state.customers.get(tokenEmail)
    if (!existing) throw new Error("Unauthorized")
    const addr = {
      id: `addr_${Date.now()}`,
      ...(body as Record<string, unknown>),
    } as unknown as HttpTypes.StoreCustomerAddress
    const updated = {
      ...existing,
      addresses: [...(existing.addresses ?? []), addr],
    }
    state.customers.set(tokenEmail, updated)
    return { customer: updated } as T
  }

  if (pathname.startsWith("/store/customers/me/addresses/")) {
    const addrId = pathname.split("/")[5]
    if (!tokenEmail) throw new Error("Unauthorized")
    const existing = state.customers.get(tokenEmail)
    if (!existing) throw new Error("Unauthorized")
    if (method === "DELETE") {
      const updated = {
        ...existing,
        addresses: (existing.addresses ?? []).filter((a) => a.id !== addrId),
      }
      state.customers.set(tokenEmail, updated)
      return { id: addrId, object: "address", deleted: true, parent: updated } as T
    }
    if (method === "POST") {
      const updated = {
        ...existing,
        addresses: (existing.addresses ?? []).map((a) =>
          a.id === addrId ? { ...a, ...(body as Record<string, unknown>) } : a
        ),
      }
      state.customers.set(tokenEmail, updated)
      return { customer: updated } as T
    }
  }

  // Orders
  if (pathname === "/store/orders" && method === "GET") {
    return { orders: Array.from(state.orders.values()) } as T
  }
  if (pathname.startsWith("/store/orders/") && method === "GET") {
    const id = pathname.split("/")[3]
    const order = state.orders.get(id)
    if (!order) throw new Error(`Order ${id} not found`)
    return { order } as T
  }

  // Wishlist (Storefront + Customer)
  if (
    pathname === "/store/mystore/wishlist" ||
    pathname === "/store/customers/me/wishlist" ||
    pathname.startsWith("/store/mystore/wishlist/items") ||
    pathname === "/store/mystore/wishlist/merge"
  ) {
    const guestHeader = String(
      init?.headers?.["x-mystore-guest"] ||
        init?.headers?.["X-Mystore-Guest"] ||
        "default"
    )
    const ownerType: "customer" | "guest" = tokenEmail ? "customer" : "guest"
    const ownerKey = tokenEmail ? `customer:${tokenEmail}` : `guest:${guestHeader}`
    const current = state.wishlists.get(ownerKey) ?? []

    if (
      (pathname === "/store/mystore/wishlist" ||
        pathname === "/store/customers/me/wishlist") &&
      method === "GET"
    ) {
      return {
        wishlist: buildMockWishlistPayload(state, ownerKey, ownerType),
      } as T
    }

    if (pathname === "/store/mystore/wishlist/items" && method === "POST") {
      const productId = String(body.product_id || "").trim()
      if (productId && !current.includes(productId)) {
        state.wishlists.set(ownerKey, [...current, productId])
      }
      return {
        wishlist: buildMockWishlistPayload(state, ownerKey, ownerType),
      } as T
    }

    if (
      pathname.startsWith("/store/mystore/wishlist/items/") &&
      method === "DELETE"
    ) {
      const productId = decodeURIComponent(pathname.split("/")[5] || "")
      state.wishlists.set(
        ownerKey,
        current.filter((id) => id !== productId)
      )
      return {
        deleted: true,
        wishlist: buildMockWishlistPayload(state, ownerKey, ownerType),
      } as T
    }

    if (pathname === "/store/mystore/wishlist/merge" && method === "POST") {
      if (tokenEmail) {
        const guestKey = `guest:${guestHeader}`
        const guestItems = state.wishlists.get(guestKey) ?? []
        const merged = Array.from(new Set([...current, ...guestItems]))
        state.wishlists.set(ownerKey, merged)
        state.wishlists.delete(guestKey)
        return {
          merged_count: guestItems.length,
          wishlist: buildMockWishlistPayload(state, ownerKey, "customer"),
        } as T
      }
      return {
        merged_count: 0,
        wishlist: buildMockWishlistPayload(state, ownerKey, ownerType),
      } as T
    }
  }

  // MyShop Public Store Lookup
  if (pathname === "/store/mystore/stores" && method === "GET") {
    const activeStores = state.myshopStores
      .filter((s) => s.status === "active")
      .map((s) => ({
        id: s.id,
        name: s.name,
        slug: s.slug,
        primary_domain: s.primary_domain,
        status: s.status,
      }))
    return { stores: activeStores } as T
  }

  if (pathname.startsWith("/store/mystore/stores/") && method === "GET") {
    const candidateSlug = decodeURIComponent(
      pathname.split("/").slice(4).join("/")
    )
      .trim()
      .toLowerCase()

    if (isReservedTenantSlug(candidateSlug)) {
      return {
        exists: false,
        status: "reserved_slug",
        message: `O slug '${candidateSlug}' e reservado pela plataforma MyShop.`,
      } as T
    }

    const normalized = normalizeTenantSlug(candidateSlug)
    if (!normalized) {
      return {
        exists: false,
        status: "invalid_slug",
        message: "Identificador da loja invalido.",
      } as T
    }

    const match = state.myshopStores.find(
      (s) => s.slug.toLowerCase() === normalized
    )
    if (!match) {
      return {
        exists: false,
        status: "not_found",
        message: `Loja '${normalized}' nao encontrada.`,
      } as T
    }

    if (match.status !== "active") {
      return {
        exists: false,
        status: "suspended",
        message: `Loja '${normalized}' encontra-se suspensa.`,
      } as T
    }

    return {
      exists: true,
      store: {
        id: match.id,
        name: match.name,
        slug: match.slug,
        primary_domain: match.primary_domain,
        status: match.status,
      },
    } as T
  }

  // MyStore Multi-Tenant Themes (Storefront)
  if (pathname === "/store/mystore/themes" && method === "GET") {
    return { themes: listMockThemeReleases() } as T
  }

  if (pathname === "/store/mystore/theme" && method === "GET") {
    const tenantSlug = query.tenant ? String(query.tenant).toLowerCase() : ""
    const hostParam = query.host
      ? String(query.host).split(",")[0].trim().toLowerCase().replace(/:\d+$/, "")
      : ""
    const previewMode = String(query.preview || "") === "draft"

    if (tenantSlug) {
      if (isReservedTenantSlug(tenantSlug)) {
        throw new Error(`O slug '${tenantSlug}' e reservado pela plataforma MyShop.`)
      }
      if (!normalizeTenantSlug(tenantSlug)) {
        throw new Error("Identificador da loja invalido.")
      }
    }

    let store = tenantSlug
      ? state.myshopStores.find((s) => s.slug.toLowerCase() === tenantSlug)
      : undefined

    if (!store && !tenantSlug && hostParam) {
      store = state.myshopStores.find(
        (s) => s.primary_domain.toLowerCase() === hostParam
      )
    }

    if (!store && !tenantSlug) {
      store =
        state.myshopStores.find((s) => s.status === "active") ||
        state.myshopStores[0]
    }

    if (!store || !store.installation || store.status !== "active") {
      throw new Error("Loja nao encontrada ou suspensa.")
    }

    const registered = getRegisteredTheme(
      store.installation.theme_id,
      store.installation.theme_version
    )

    return {
      store: {
        id: store.id,
        name: store.name,
        slug: store.slug,
        primary_domain: store.primary_domain,
        sales_channel_id: store.sales_channel_id ?? null,
      },
      theme: {
        theme_id: store.installation.theme_id,
        theme_version: store.installation.theme_version,
        published_revision: store.installation.published_revision,
        manifest: registered?.manifest ?? null,
        settings: previewMode
          ? store.installation.draft_settings_json
          : store.installation.settings_json,
        sections: previewMode
          ? store.installation.draft_sections_json
          : store.installation.sections_json,
      },
    } as T
  }

  // MyStore Multi-Tenant Themes (Admin / Theme Studio)
  if (pathname === "/admin/mystore/themes" && method === "GET") {
    return { themes: listMockThemeReleases() } as T
  }

  if (pathname === "/admin/mystore/themes/validate" && method === "POST") {
    const result = validateMindshopTheme(body.settings, body.sections)
    return { valid: result.valid, report: result.report } as T
  }

  if (pathname === "/admin/mystore/stores" && method === "GET") {
    return {
      stores: state.myshopStores,
      count: state.myshopStores.length,
    } as T
  }

  if (pathname === "/admin/mystore/stores/sync" && method === "POST") {
    return {
      synced_count: state.myshopStores.length,
      stores: state.myshopStores,
    } as T
  }

  if (pathname === "/admin/mystore/stores" && method === "POST") {
    const name = String(body.name || "").trim().replace(/\s+/g, " ")
    const rawSlugProvided =
      typeof body.slug === "string" ? body.slug.trim() : ""

    if (!name || !rawSlugProvided) {
      throw new Error("Informe o nome da loja e o identificador (slug).")
    }

    if (name.length < 2 || name.length > 40) {
      throw new Error("O nome da loja deve ter entre 2 e 40 caracteres.")
    }

    const nameCollision = findDuplicateStoreName(name, state.myshopStores)
    if (nameCollision) {
      throw new Error(
        `O nome de loja '${name}' ja esta em uso por '${nameCollision.name}'. Escolha outro nome para continuar.`
      )
    }

    const slugValidation = validateExplicitStoreSlug(rawSlugProvided)
    if (!slugValidation.valid) {
      throw new Error(slugValidation.reason)
    }

    const rawSlug = slugValidation.normalized
    const primaryDomain =
      String(body.primary_domain || "").trim().toLowerCase() ||
      `${rawSlug}.myshop.local`
    const themeId = String(body.theme_id || "obsidian-noir")
    const themeVersion = String(body.theme_version || "1.0.0")

    if (state.myshopStores.some((s) => s.slug.toLowerCase() === rawSlug)) {
      throw new Error(`Ja existe uma loja com o slug '${rawSlug}'.`)
    }

    if (
      state.myshopStores.some(
        (s) => s.primary_domain.toLowerCase() === primaryDomain
      )
    ) {
      throw new Error(
        `O dominio '${primaryDomain}' ja esta em uso por outra loja.`
      )
    }

    const registered =
      getRegisteredTheme(themeId, themeVersion) ??
      getRegisteredTheme("obsidian-noir", "1.0.0")!

    const settings: ThemeSettings = structuredClone(registered.defaultSettings)
    settings.brand.store_name = name
    settings.footer.copyright_owner = name
    const sections: SectionInstance[] = structuredClone(
      registered.defaultSections
    )
    const validation = validateMindshopTheme(settings, sections)

    const storeId = `mstore_${Date.now()}`
    const installationId = `tinst_${Date.now()}`
    const publication: AdminPublicationDTO = {
      id: `tpub_${Date.now()}`,
      publication_number: 1,
      theme_id: registered.manifest.id,
      theme_version: registered.manifest.version,
      settings_snapshot: structuredClone(settings),
      sections_snapshot: structuredClone(sections),
      validation_report: validation.report,
      published_by: "merchant-studio",
      published_at: new Date().toISOString(),
    }

    const createdStore: AdminMyshopStoreDTO = {
      id: storeId,
      name,
      slug: rawSlug,
      status: "active",
      primary_domain: primaryDomain,
      installation: {
        id: installationId,
        theme_id: registered.manifest.id,
        theme_version: registered.manifest.version,
        published_revision: 1,
        settings_json: settings,
        draft_settings_json: structuredClone(settings),
        sections_json: sections,
        draft_sections_json: structuredClone(sections),
        validation_report: validation.report,
      },
      publications: [publication],
    }

    state.myshopStores.push(createdStore)
    return {
      store: createdStore,
      installation: createdStore.installation,
    } as T
  }

  if (
    pathname.startsWith("/admin/mystore/stores/") &&
    !pathname.includes("/theme/") &&
    !pathname.endsWith("/status") &&
    !pathname.endsWith("/publications") &&
    method === "PATCH"
  ) {
    const storeId = pathname.split("/")[4]
    const existing = state.myshopStores.find((s) => s.id === storeId)
    if (!existing) {
      throw new Error(`Loja '${storeId}' nao encontrada.`)
    }

    if (typeof body.name === "string") {
      const cleanedName = body.name.trim().replace(/\s+/g, " ")
      if (cleanedName.length < 2 || cleanedName.length > 40) {
        throw new Error("O nome da loja deve ter entre 2 e 40 caracteres.")
      }
      const duplicate = findDuplicateStoreName(
        cleanedName,
        state.myshopStores,
        existing.id
      )
      if (duplicate) {
        throw new Error(
          `O nome de loja '${cleanedName}' ja esta em uso por '${duplicate.name}'. Escolha outro nome para continuar.`
        )
      }
      existing.name = cleanedName
      if (existing.installation) {
        existing.installation.settings_json.brand.store_name = cleanedName
        existing.installation.draft_settings_json.brand.store_name = cleanedName
      }
    }

    if (typeof body.slug === "string") {
      const slugValidation = validateExplicitStoreSlug(body.slug)
      if (!slugValidation.valid) {
        throw new Error(slugValidation.reason)
      }
      if (
        state.myshopStores.some(
          (s) => s.id !== existing.id && s.slug === slugValidation.normalized
        )
      ) {
        throw new Error(
          `Ja existe uma loja com o slug '${slugValidation.normalized}'.`
        )
      }
      existing.slug = slugValidation.normalized
    }

    if (typeof body.primary_domain === "string") {
      const nextDomain = body.primary_domain.trim().toLowerCase()
      if (
        state.myshopStores.some(
          (s) => s.id !== existing.id && s.primary_domain === nextDomain
        )
      ) {
        throw new Error(`O dominio '${nextDomain}' ja esta em uso.`)
      }
      existing.primary_domain = nextDomain
    }

    return { store: existing } as T
  }

  if (
    pathname.startsWith("/admin/mystore/stores/") &&
    pathname.includes("/theme/") &&
    method === "POST"
  ) {
    const parts = pathname.split("/")
    const storeId = parts[4]
    const action = parts[6]
    const store = state.myshopStores.find((s) => s.id === storeId)
    if (!store || !store.installation) {
      throw new Error(`Loja '${storeId}' nao encontrada`)
    }

    if (action === "draft") {
      const validation = validateMindshopTheme(body.settings, body.sections)
      if (!validation.valid || !validation.settings || !validation.sections) {
        throw new Error(
          validation.report.errors.join(" ") ||
            "Configuracao rejeitada pelas regras Mindshop"
        )
      }

      store.installation = {
        ...store.installation,
        draft_settings_json: structuredClone(validation.settings),
        draft_sections_json: structuredClone(validation.sections),
        validation_report: validation.report,
      }
      return {
        installation: store.installation,
        report: validation.report,
      } as T
    }

    if (action === "publish") {
      const validation = validateMindshopTheme(
        store.installation.draft_settings_json,
        store.installation.draft_sections_json
      )
      if (!validation.valid || !validation.settings || !validation.sections) {
        throw new Error(
          validation.report.errors.join(" ") ||
            "Rascunho invalido para publicacao"
        )
      }

      const nextRev = store.installation.published_revision + 1
      const publication: AdminPublicationDTO = {
        id: `tpub_${Date.now()}`,
        publication_number: nextRev,
        theme_id: store.installation.theme_id,
        theme_version: store.installation.theme_version,
        settings_snapshot: structuredClone(validation.settings),
        sections_snapshot: structuredClone(validation.sections),
        validation_report: validation.report,
        published_by: "merchant-studio",
        published_at: new Date().toISOString(),
      }

      store.installation = {
        ...store.installation,
        published_revision: nextRev,
        settings_json: structuredClone(validation.settings),
        sections_json: structuredClone(validation.sections),
        validation_report: validation.report,
      }
      store.publications = [publication, ...store.publications]
      return {
        installation: store.installation,
        publication,
        report: validation.report,
      } as T
    }

    if (action === "switch") {
      const targetThemeId = String(body.theme_id || "obsidian-noir")
      const targetVersion = String(body.theme_version || "1.0.0")
      const publishImmediately = body.publish_immediately !== false
      const registered = getRegisteredTheme(targetThemeId, targetVersion)
      if (!registered) {
        throw new Error(
          `Tema '${targetThemeId}@${targetVersion}' nao esta homologado.`
        )
      }

      const prevBrand = store.installation.settings_json.brand
      const prevAnnouncement = store.installation.settings_json.announcement
      const prevHeroBadge = store.installation.settings_json.hero?.badge
      const nextSettings: ThemeSettings = structuredClone(
        registered.defaultSettings
      )
      nextSettings.brand = {
        ...nextSettings.brand,
        store_name: prevBrand.store_name || store.name,
        logo_url: prevBrand.logo_url ?? null,
      }
      if (prevAnnouncement) {
        nextSettings.announcement = {
          ...nextSettings.announcement,
          ...prevAnnouncement,
        }
      }
      if (prevHeroBadge) {
        nextSettings.hero.badge = prevHeroBadge
      }
      nextSettings.footer.copyright_owner =
        prevBrand.store_name || store.name

      const nextSections: SectionInstance[] = structuredClone(
        registered.defaultSections
      )
      const validation = validateMindshopTheme(nextSettings, nextSections)
      const nextRev = publishImmediately
        ? store.installation.published_revision + 1
        : store.installation.published_revision

      store.installation = {
        ...store.installation,
        theme_id: registered.manifest.id,
        theme_version: registered.manifest.version,
        published_revision: nextRev,
        draft_settings_json: structuredClone(nextSettings),
        draft_sections_json: structuredClone(nextSections),
        settings_json: publishImmediately
          ? structuredClone(nextSettings)
          : store.installation.settings_json,
        sections_json: publishImmediately
          ? structuredClone(nextSections)
          : store.installation.sections_json,
        validation_report: validation.report,
      }

      if (publishImmediately) {
        const publication: AdminPublicationDTO = {
          id: `tpub_${Date.now()}`,
          publication_number: nextRev,
          theme_id: registered.manifest.id,
          theme_version: registered.manifest.version,
          settings_snapshot: structuredClone(nextSettings),
          sections_snapshot: structuredClone(nextSections),
          validation_report: validation.report,
          published_by: "theme-switch",
          published_at: new Date().toISOString(),
        }
        store.publications = [publication, ...store.publications]
      }

      return { installation: store.installation } as T
    }

    if (action === "rollback") {
      const pubId = String(body.publication_id || "")
      const targetPub = store.publications.find((p) => p.id === pubId)
      if (!targetPub) {
        throw new Error("Snapshot de publicacao nao encontrado.")
      }

      const nextRev = store.installation.published_revision + 1
      const restoredSettings = structuredClone(targetPub.settings_snapshot)
      const restoredSections = structuredClone(targetPub.sections_snapshot)
      const validation = validateMindshopTheme(
        restoredSettings,
        restoredSections
      )

      store.installation = {
        ...store.installation,
        theme_id: targetPub.theme_id,
        theme_version: targetPub.theme_version,
        published_revision: nextRev,
        settings_json: restoredSettings,
        draft_settings_json: structuredClone(restoredSettings),
        sections_json: restoredSections,
        draft_sections_json: structuredClone(restoredSections),
        validation_report: validation.report,
      }

      const newPub: AdminPublicationDTO = {
        id: `tpub_${Date.now()}`,
        publication_number: nextRev,
        theme_id: targetPub.theme_id,
        theme_version: targetPub.theme_version,
        settings_snapshot: structuredClone(restoredSettings),
        sections_snapshot: structuredClone(restoredSections),
        validation_report: validation.report,
        published_by: `rollback->#${targetPub.publication_number}`,
        published_at: new Date().toISOString(),
      }
      store.publications = [newPub, ...store.publications]

      return {
        installation: store.installation,
        publication: newPub,
      } as T
    }
  }

  return {} as T
}
