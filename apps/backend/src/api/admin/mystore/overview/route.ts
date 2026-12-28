import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  getBackendIntegrationsSummary,
  getStorageConfig,
} from "../../../../lib/env"
import { MYSHOP_MODULE } from "../../../../modules/myshop"
import MyshopModuleService from "../../../../modules/myshop/service"
import { resolveTenantBySlug } from "../../../../lib/tenant-resolution"
import type { OverviewQuerySchema } from "../middlewares"
import { getAdminActorId } from "../../../../lib/store-ownership"

type QueryGraph = {
  graph: (params: {
    entity: string
    fields: string[]
    filters?: Record<string, unknown>
    pagination?: { skip?: number; take?: number; order?: Record<string, "ASC" | "DESC"> }
  }) => Promise<{ data?: unknown[]; metadata?: { count?: number } }>
}

type OrderSummaryRow = {
  id: string
  display_id?: number
  email?: string | null
  currency_code?: string
  total?: number | string | null
  status?: string
  payment_status?: string
  fulfillment_status?: string
  sales_channel_id?: string | null
  created_at?: string | Date
  items?: Array<{ id?: string }> | null
  shipping_address?: {
    first_name?: string | null
    last_name?: string | null
    phone?: string | null
    city?: string | null
  } | null
}

const ORDER_PAGE_SIZE = 250
const MAX_ORDERS_SCAN = 5000

function isCanceledOrder(order: OrderSummaryRow): boolean {
  const status = String(order.status ?? "").toLowerCase()
  const paymentStatus = String(order.payment_status ?? "").toLowerCase()
  return status === "canceled" || status === "cancelled" || paymentStatus === "refunded"
}

export async function GET(
  req: AuthenticatedMedusaRequest<unknown, OverviewQuerySchema>,
  res: MedusaResponse
) {
  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY) as QueryGraph
  const requestedStoreId = req.validatedQuery?.store_id?.trim() || ""

  const stores = await myshopService.listMyshopStores(
    { owner_user_id: getAdminActorId(req) ?? "__no_owner__" },
    { order: { created_at: "DESC" }, take: 100 }
  )

  const selectedStore =
    requestedStoreId && requestedStoreId !== "all"
      ? (stores.find((s) => s.id === requestedStoreId) ?? null)
      : null

  if (requestedStoreId && requestedStoreId !== "all" && !selectedStore) {
    return res.status(404).json({
      type: "not_found",
      message: "Loja não encontrada.",
    })
  }

  const tenantChecks = await Promise.all(
    stores.map((store) =>
      resolveTenantBySlug(myshopService, store.slug, {
        allowSuspended: true,
        scope: req.scope,
      })
    )
  )
  if (
    tenantChecks.some(
      (tenant, index) => !tenant.ok || tenant.store.id !== stores[index].id
    )
  ) {
    return res.status(409).json({
      type: "store_channel_conflict",
      message:
        "Uma ou mais lojas precisam de um canal de vendas exclusivo antes de consultar os dados.",
    })
  }

  const storeIds = stores.map((store) => store.id)
  const [installations, publicationGroups] =
    storeIds.length > 0
      ? await Promise.all([
          myshopService.listThemeInstallations({ store_id: storeIds }),
          Promise.all(
            storeIds.map((storeId) =>
              myshopService.listThemePublications(
                { store_id: storeId },
                { order: { published_at: "DESC" }, take: 5 }
              )
            )
          ),
        ])
      : [[], []]
  const publications = publicationGroups
    .flat()
    .sort(
      (a, b) =>
        new Date(b.published_at).getTime() -
        new Date(a.published_at).getTime()
    )
    .slice(0, 20)
  const salesChannelIds = Array.from(
    new Set(
      stores
        .map((store) => store.sales_channel_id)
        .filter((id): id is string => Boolean(id))
    )
  )

  const installationByStoreId = new Map(
    installations.map((inst) => [inst.store_id, inst])
  )

  let ordersTotalCount = 0
  let grossRevenueAoa = 0
  let recentOrders: Array<{
    id: string
    display_id: number
    email: string | null
    customer_name: string
    currency_code: string
    total: number
    status: string
    payment_status: string
    fulfillment_status: string
    created_at: string
    items_count: number
    shipping_phone: string | null
    shipping_city: string | null
  }> = []

  const selectedChannelIds = selectedStore
    ? selectedStore.sales_channel_id
      ? [selectedStore.sales_channel_id]
      : []
    : salesChannelIds
  const shouldQueryOrders = selectedChannelIds.length > 0
  if (shouldQueryOrders) {
    const filters: Record<string, unknown> = {
      sales_channel_id: selectedChannelIds,
    }

    let skip = 0
    while (skip < MAX_ORDERS_SCAN) {
      const { data, metadata } = await query.graph({
        entity: "order",
        fields: [
          "id",
          "display_id",
          "email",
          "currency_code",
          "total",
          "status",
          "payment_status",
          "fulfillment_status",
          "sales_channel_id",
          "created_at",
          "items.id",
          "shipping_address.first_name",
          "shipping_address.last_name",
          "shipping_address.phone",
          "shipping_address.city",
        ],
        filters,
        pagination: {
          skip,
          take: ORDER_PAGE_SIZE,
          order: { created_at: "DESC" },
        },
      })

      const page = (data ?? []) as OrderSummaryRow[]
      if (skip === 0) {
        ordersTotalCount =
          typeof metadata?.count === "number" ? metadata.count : page.length
        recentOrders = page.slice(0, 6).map((order) => {
          const customerName = [
            order.shipping_address?.first_name,
            order.shipping_address?.last_name,
          ]
            .filter(Boolean)
            .join(" ")
          return {
            id: order.id,
            display_id: Number(order.display_id ?? 0),
            email: order.email ?? null,
            customer_name: customerName || order.email || "Cliente",
            currency_code: (order.currency_code ?? "aoa").toLowerCase(),
            total: Number(order.total ?? 0),
            status: order.status ?? "pending",
            payment_status: order.payment_status ?? "awaiting",
            fulfillment_status: order.fulfillment_status ?? "not_fulfilled",
            created_at:
              order.created_at instanceof Date
                ? order.created_at.toISOString()
                : String(order.created_at ?? new Date().toISOString()),
            items_count: Array.isArray(order.items) ? order.items.length : 0,
            shipping_phone: order.shipping_address?.phone ?? null,
            shipping_city: order.shipping_address?.city ?? null,
          }
        })
      }

      for (const order of page) {
        if (isCanceledOrder(order)) continue
        const currency = String(order.currency_code ?? "aoa").toUpperCase()
        if (currency !== "AOA") continue
        const amount = Number(order.total ?? 0)
        if (Number.isFinite(amount) && amount > 0) {
          grossRevenueAoa += amount
        }
      }

      if (page.length < ORDER_PAGE_SIZE) {
        break
      }
      skip += page.length
      if (typeof metadata?.count === "number" && skip >= metadata.count) {
        break
      }
    }
  }

  let productsTotalCount = 0
  let publishedProductsCount = 0
  const shouldQueryProducts = selectedChannelIds.length > 0
  if (shouldQueryProducts) {
    const productFilters: Record<string, unknown> = {
      sales_channels: { id: selectedChannelIds },
    }

    const [allRes, publishedRes] = await Promise.all([
      query.graph({
        entity: "product",
        fields: ["id"],
        filters: productFilters,
        pagination: { take: 1 },
      }),
      query.graph({
        entity: "product",
        fields: ["id"],
        filters: { ...productFilters, status: "published" },
        pagination: { take: 1 },
      }),
    ])
    productsTotalCount =
      typeof allRes.metadata?.count === "number"
        ? allRes.metadata.count
        : (allRes.data?.length ?? 0)
    publishedProductsCount =
      typeof publishedRes.metadata?.count === "number"
        ? publishedRes.metadata.count
        : (publishedRes.data?.length ?? 0)
  }

  const integrationsSummary = getBackendIntegrationsSummary()
  const storage = getStorageConfig()
  const activeStores = stores.filter((s) => s.status === "active")
  const publishedStores = stores.filter((s) => {
    const inst = installationByStoreId.get(s.id)
    return Boolean(inst && inst.published_revision > 0)
  })

  const selectedInstallation = selectedStore
    ? (installationByStoreId.get(selectedStore.id) ?? null)
    : null
  const isSelectedStorePublished = Boolean(
    selectedInstallation && selectedInstallation.published_revision > 0
  )

  const filteredPublications = selectedStore
    ? publications.filter((p) => p.store_id === selectedStore.id).slice(0, 5)
    : publications.slice(0, 5)

  res.setHeader("Cache-Control", "private, no-store, max-age=0")
  return res.status(200).json({
    active_store_id: selectedStore?.id ?? null,
    metrics: {
      stores_total: stores.length,
      stores_active: activeStores.length,
      stores_published: publishedStores.length,
      orders_total: ordersTotalCount,
      gross_revenue_aoa: Math.round(grossRevenueAoa),
      products_total: productsTotalCount,
      published_products_total: publishedProductsCount,
    },
    stores: stores.map((store) => {
      const inst = installationByStoreId.get(store.id) ?? null
      return {
        id: store.id,
        name: store.name,
        slug: store.slug,
        status: store.status,
        primary_domain: store.primary_domain,
        sales_channel_id: store.sales_channel_id ?? null,
        default_country_code: store.default_country_code ?? "ao",
        theme_id: inst?.theme_id ?? null,
        theme_version: inst?.theme_version ?? null,
        published_revision: inst?.published_revision ?? 0,
      }
    }),
    recent_orders: recentOrders,
    recent_publications: filteredPublications,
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
        done: selectedStore
          ? selectedStore.status === "active"
          : activeStores.length > 0,
        detail: selectedStore
          ? selectedStore.status === "active"
            ? `${selectedStore.name} está ativa e pronta para vender.`
            : `${selectedStore.name} está suspensa neste momento.`
          : activeStores.length > 0
            ? `${activeStores.length} loja(s) online pronta(s) para vender.`
            : "Crie e ative a sua primeira loja MyShop em Configurações.",
        href: "/settings/stores",
      },
      {
        id: "catalog-ready",
        label: "Produtos publicados no catálogo",
        done: publishedProductsCount > 0,
        detail:
          publishedProductsCount > 0
            ? selectedStore
              ? `${publishedProductsCount} produto(s) publicado(s) em ${selectedStore.name}.`
              : `${publishedProductsCount} produto(s) publicado(s) no catálogo.`
            : selectedStore
              ? `Ainda não há produtos publicados em ${selectedStore.name}.`
              : "Adicione e publique produtos para começar a vender.",
        href: "/products/catalog-studio",
      },
      {
        id: "theme-published",
        label: "Tema publicado na montra",
        done: selectedStore ? isSelectedStorePublished : publishedStores.length > 0,
        detail: selectedStore
          ? isSelectedStorePublished
            ? `Revisão #${selectedInstallation?.published_revision} publicada na montra.`
            : `Aplique e publique um tema para ${selectedStore.name}.`
          : publishedStores.length > 0
            ? `${publishedStores.length} montra(s) com revisão publicada.`
            : "Aplique e publique um tema oficial no Catálogo de Temas.",
        href: selectedStore ? `/themes?store=${selectedStore.id}` : "/themes?tab=catalog",
      },
      {
        id: "tigris-storage",
        label: "Armazenamento Tigris Storage",
        done: storage.provider === "tigris" && storage.configured,
        detail:
          storage.provider === "tigris" && storage.configured
            ? `Bucket público ${storage.publicBucket} ligado (egress gratuito).`
            : "Configure TIGRIS_PUBLIC_BUCKET e as chaves Tigris para imagens globais.",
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
