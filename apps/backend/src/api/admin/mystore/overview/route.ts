import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import {
  getBackendIntegrationsSummary,
  getStorageConfig,
} from "../../../../lib/env"
import { MYSHOP_MODULE } from "../../../../modules/myshop"
import MyshopModuleService from "../../../../modules/myshop/service"

type OrderSummaryRow = {
  id: string
  display_id?: number
  email?: string | null
  currency_code?: string
  total?: number
  status?: string
  payment_status?: string
  created_at?: string | Date
}

export async function GET(
  _req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const myshopService = _req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)

  const [stores, installations, publications] = await Promise.all([
    myshopService.listMyshopStores({}, { order: { created_at: "DESC" }, take: 50 }),
    myshopService.listThemeInstallations({}),
    myshopService.listThemePublications(
      {},
      { order: { published_at: "DESC" }, take: 10 }
    ),
  ])

  const installationByStoreId = new Map(
    installations.map((inst) => [inst.store_id, inst])
  )

  let ordersTotalCount = 0
  let grossRevenueAoa = 0
  let recentOrders: OrderSummaryRow[] = []

  try {
    const orderService = _req.scope.resolve(Modules.ORDER) as {
      listAndCountOrders: (
        filters?: Record<string, unknown>,
        config?: Record<string, unknown>
      ) => Promise<[OrderSummaryRow[], number]>
    }
    const [orders, count] = await orderService.listAndCountOrders(
      {},
      {
        order: { created_at: "DESC" },
        take: 12,
        select: [
          "id",
          "display_id",
          "email",
          "currency_code",
          "total",
          "status",
          "payment_status",
          "created_at",
        ],
      }
    )
    ordersTotalCount = count
    recentOrders = orders.slice(0, 6)
    grossRevenueAoa = orders.reduce((acc, order) => {
      const amount = Number(order.total ?? 0)
      return acc + (Number.isFinite(amount) ? amount : 0)
    }, 0)
  } catch {
    // Graceful fallback when order module isn't seeded yet
  }

  let productsTotalCount = 0
  try {
    const productService = _req.scope.resolve(Modules.PRODUCT) as {
      listAndCountProducts: (
        filters?: Record<string, unknown>,
        config?: Record<string, unknown>
      ) => Promise<[unknown[], number]>
    }
    const [, count] = await productService.listAndCountProducts(
      {},
      { take: 1, select: ["id"] }
    )
    productsTotalCount = count
  } catch {
    // Graceful fallback when product module isn't seeded yet
  }

  const integrationsSummary = getBackendIntegrationsSummary()
  const storage = getStorageConfig()
  const activeStores = stores.filter((s) => s.status === "active")
  const publishedStores = stores.filter((s) => {
    const inst = installationByStoreId.get(s.id)
    return Boolean(inst && inst.published_revision > 0)
  })

  res.setHeader("Cache-Control", "private, no-store, max-age=0")
  return res.status(200).json({
    metrics: {
      stores_total: stores.length,
      stores_active: activeStores.length,
      stores_published: publishedStores.length,
      orders_total: ordersTotalCount,
      gross_revenue_aoa: Math.round(grossRevenueAoa),
      products_total: productsTotalCount,
    },
    stores: stores.map((store) => {
      const inst = installationByStoreId.get(store.id) ?? null
      return {
        id: store.id,
        name: store.name,
        slug: store.slug,
        status: store.status,
        primary_domain: store.primary_domain,
        default_country_code: store.default_country_code ?? "ao",
        theme_id: inst?.theme_id ?? null,
        theme_version: inst?.theme_version ?? null,
        published_revision: inst?.published_revision ?? 0,
      }
    }),
    recent_orders: recentOrders,
    recent_publications: publications.slice(0, 5),
    storage: {
      provider: storage.provider,
      configured: storage.configured,
      bucket: storage.bucket ?? null,
      endpoint: storage.endpoint ?? null,
    },
    checklist: [
      {
        id: "store-active",
        label: "Loja multi-tenant ativa",
        done: activeStores.length > 0,
        detail:
          activeStores.length > 0
            ? `${activeStores.length} loja(s) online pronta(s) para vender.`
            : "Crie e ative a sua primeira loja MyShop em Configurações.",
        href: "/settings/stores",
      },
      {
        id: "theme-published",
        label: "Tema publicado na montra",
        done: publishedStores.length > 0,
        detail:
          publishedStores.length > 0
            ? `${publishedStores.length} montra(s) com revisão publicada.`
            : "Aplique e publique um tema oficial no Catálogo de Temas.",
        href: "/themes?tab=catalog",
      },
      {
        id: "backblaze-b2",
        label: "Armazenamento Backblaze B2",
        done: storage.provider === "backblaze_b2" && storage.configured,
        detail:
          storage.provider === "backblaze_b2" && storage.configured
            ? `Bucket ${storage.bucket} ligado fora do PostgreSQL.`
            : "Configure B2_BUCKET e B2_KEY_ID para armazenar imagens na Backblaze.",
        href: "/settings/integrations",
      },
      {
        id: "appypay",
        label: "Pagamentos AppyPay (Multicaixa)",
        done: Boolean(
          integrationsSummary.items.find((i) => i.id === "appypay")?.configured
        ),
        detail:
          "Multicaixa Express e Referência requerem conta e aplicação ativa na AppyPay.",
        href: "/settings/integrations",
      },
      {
        id: "whatsapp",
        label: "Notificações WhatsApp Business",
        done: Boolean(
          integrationsSummary.items.find((i) => i.id === "whatsapp")?.configured
        ),
        detail:
          "Confirmações de pedido e referências Multicaixa enviadas automaticamente.",
        href: "/settings/integrations",
      },
    ],
  })
}
