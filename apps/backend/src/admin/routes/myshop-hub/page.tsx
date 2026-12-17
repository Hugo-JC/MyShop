import { defineRouteConfig } from "@medusajs/admin-sdk"
import {
  ArrowUpRightOnBox,
  BuildingStorefront,
  CheckCircleSolid,
  CogSixTooth,
  CreditCard,
  ShoppingBag,
  Swatch,
  Tag,
} from "@medusajs/icons"
import { Button, Container, Heading, Select, Text } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { sdk } from "../../lib/client"
import {
  formatAoaCurrency,
  STOREFRONT_BASE_URL,
} from "../../lib/design-tokens"

type OverviewResponse = {
  metrics: {
    stores_total: number
    stores_active: number
    stores_published: number
    orders_total: number
    gross_revenue_aoa: number
    products_total: number
  }
  stores: {
    id: string
    name: string
    slug: string
    status: "active" | "suspended"
    primary_domain: string
    default_country_code: string
    theme_id: string | null
    theme_version: string | null
    published_revision: number
  }[]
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
  checklist: {
    id: string
    label: string
    done: boolean
    detail: string
    href: string
  }[]
}

const MyShopHubPage = () => {
  const [selectedStoreId, setSelectedStoreId] = useState<string>("")

  const { data, isLoading } = useQuery({
    queryKey: ["mystore-admin-overview"],
    queryFn: () =>
      sdk.client.fetch<OverviewResponse>("/admin/mystore/overview"),
    refetchInterval: 30_000,
  })

  const stores = data?.stores ?? []
  const activeStore = useMemo(
    () => stores.find((s) => s.id === selectedStoreId) ?? stores[0] ?? null,
    [stores, selectedStoreId]
  )

  const metrics = data?.metrics
  const checklist = data?.checklist ?? []
  const doneChecklistCount = checklist.filter((c) => c.done).length

  const liveStorefrontUrl = activeStore
    ? `${STOREFRONT_BASE_URL}/${activeStore.slug}/${activeStore.default_country_code || "ao"}`
    : STOREFRONT_BASE_URL

  return (
    <div className="flex flex-col gap-6 rounded-3xl bg-[#FAF9F7] p-6">
      {/* Shopify-style Command Header */}
      <Container className="rounded-3xl border-0 bg-white p-7 shadow-[0_4px_30px_-10px_rgba(24,24,27,0.06)]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-2xl">
            <Text size="xsmall" className="font-medium text-[#6B7280]">
              Centro de Comando Multi-Tenant · Angola
            </Text>
            <Heading
              level="h1"
              className="mt-1 text-2xl font-semibold tracking-tight text-[#1A1C20]"
            >
              Painel MyShop
            </Heading>
            <Text size="small" className="mt-1.5 leading-relaxed text-[#5A606D]">
              Gerencie lojas em Kwanza (AOA), personalize temas no estilo
              Shopify, acompanhe pedidos AppyPay e publique ativos na Backblaze
              B2 num único lugar.
            </Text>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {stores.length > 0 && (
              <div className="w-52">
                <Select
                  value={activeStore?.id ?? ""}
                  onValueChange={(value) => setSelectedStoreId(value)}
                >
                  <Select.Trigger className="rounded-xl bg-[#F6F6F4]">
                    <Select.Value placeholder="Selecionar loja" />
                  </Select.Trigger>
                  <Select.Content>
                    {stores.map((store) => (
                      <Select.Item key={store.id} value={store.id}>
                        {store.name} (/{store.slug})
                      </Select.Item>
                    ))}
                  </Select.Content>
                </Select>
              </div>
            )}

            <Link to="/marketplace">
              <Button size="small" variant="secondary" className="rounded-xl">
                <Swatch className="h-3.5 w-3.5" />
                Marketplace
              </Button>
            </Link>

            <Link to="/themes">
              <Button
                size="small"
                className="rounded-xl bg-[#1F2937] text-white hover:bg-[#111827]"
              >
                Editor de Temas
              </Button>
            </Link>

            <a
              href={liveStorefrontUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#F6F6F4] px-3.5 py-2 text-xs font-medium text-[#1A1C20] transition-colors hover:bg-[#EAEAE6]"
            >
              <span>Abrir Loja</span>
              <ArrowUpRightOnBox className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        {/* 4 Clean KPI Tiles */}
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl bg-[#F6F6F4] p-5">
            <Text size="xsmall" className="text-[#6B7280]">
              Volume Bruto Recente
            </Text>
            <Text className="mt-1.5 text-2xl font-semibold tabular-nums text-[#1A1C20]">
              {isLoading
                ? "—"
                : formatAoaCurrency(metrics?.gross_revenue_aoa ?? 0)}
            </Text>
          </div>

          <div className="rounded-2xl bg-[#F6F6F4] p-5">
            <Text size="xsmall" className="text-[#6B7280]">
              Pedidos Registados
            </Text>
            <Text className="mt-1.5 text-2xl font-semibold tabular-nums text-[#1A1C20]">
              {isLoading ? "—" : metrics?.orders_total ?? 0}
            </Text>
          </div>

          <div className="rounded-2xl bg-[#F6F6F4] p-5">
            <Text size="xsmall" className="text-[#6B7280]">
              Produtos no Catálogo
            </Text>
            <Text className="mt-1.5 text-2xl font-semibold tabular-nums text-[#1A1C20]">
              {isLoading ? "—" : metrics?.products_total ?? 0}
            </Text>
          </div>

          <div className="rounded-2xl bg-[#F6F6F4] p-5">
            <Text size="xsmall" className="text-[#6B7280]">
              Lojas Ativas / Publicadas
            </Text>
            <Text className="mt-1.5 text-2xl font-semibold tabular-nums text-[#1A1C20]">
              {isLoading
                ? "—"
                : `${metrics?.stores_active ?? 0} / ${metrics?.stores_total ?? 0}`}
            </Text>
          </div>
        </div>
      </Container>

      {/* Main Split: Setup Checklist + Recent Storefront & Order Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Shopify-style Onboarding & Ops Checklist */}
        <Container className="flex flex-col gap-4 rounded-3xl border-0 bg-white p-6 shadow-[0_4px_30px_-10px_rgba(24,24,27,0.06)] lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <Heading level="h2" className="text-base font-semibold text-[#1A1C20]">
                Prontidão da Operação
              </Heading>
              <Text size="xsmall" className="mt-0.5 text-[#5A606D]">
                Estado em tempo real da montra, pagamentos AppyPay e Backblaze B2.
              </Text>
            </div>
            <span className="rounded-lg bg-[#F6F6F4] px-3 py-1 text-xs font-medium tabular-nums text-[#1A1C20]">
              {doneChecklistCount} de {checklist.length || 5} prontos
            </span>
          </div>

          <div className="flex flex-col gap-2.5">
            {checklist.map((item) => (
              <Link
                key={item.id}
                to={item.href}
                className="flex items-start justify-between gap-3 rounded-2xl bg-[#F6F6F4] p-4 transition-colors hover:bg-[#EFEFED]"
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${
                      item.done
                        ? "bg-[#ECFDF5] text-[#059669]"
                        : "bg-white text-[#6B7280]"
                    }`}
                  >
                    <CheckCircleSolid className="h-4 w-4" />
                  </div>
                  <div>
                    <Text size="small" weight="plus" className="text-[#1A1C20]">
                      {item.label}
                    </Text>
                    <Text size="xsmall" className="mt-0.5 text-[#5A606D]">
                      {item.detail}
                    </Text>
                  </div>
                </div>
                <span className="text-xs font-medium text-[#2563EB]">
                  Gerir
                </span>
              </Link>
            ))}
          </div>
        </Container>

        {/* Right: Quick Storefronts + Recent Orders */}
        <div className="flex flex-col gap-6 lg:col-span-5">
          <Container className="flex flex-col gap-4 rounded-3xl border-0 bg-white p-6 shadow-[0_4px_30px_-10px_rgba(24,24,27,0.06)]">
            <div className="flex items-center justify-between">
              <Heading level="h2" className="text-base font-semibold text-[#1A1C20]">
                Atalhos do Ecossistema
              </Heading>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Link
                to="/orders"
                className="flex items-center gap-2.5 rounded-2xl bg-[#F6F6F4] p-3.5 text-xs font-medium text-[#1A1C20] hover:bg-[#EFEFED]"
              >
                <ShoppingBag className="h-4 w-4 text-[#5A606D]" />
                <span>Pedidos</span>
              </Link>
              <Link
                to="/products"
                className="flex items-center gap-2.5 rounded-2xl bg-[#F6F6F4] p-3.5 text-xs font-medium text-[#1A1C20] hover:bg-[#EFEFED]"
              >
                <Tag className="h-4 w-4 text-[#5A606D]" />
                <span>Produtos</span>
              </Link>
              <Link
                to="/marketplace"
                className="flex items-center gap-2.5 rounded-2xl bg-[#F6F6F4] p-3.5 text-xs font-medium text-[#1A1C20] hover:bg-[#EFEFED]"
              >
                <BuildingStorefront className="h-4 w-4 text-[#5A606D]" />
                <span>Marketplace</span>
              </Link>
              <Link
                to="/integrations"
                className="flex items-center gap-2.5 rounded-2xl bg-[#F6F6F4] p-3.5 text-xs font-medium text-[#1A1C20] hover:bg-[#EFEFED]"
              >
                <CogSixTooth className="h-4 w-4 text-[#5A606D]" />
                <span>Integrações</span>
              </Link>
            </div>
          </Container>

          <Container className="flex flex-col gap-3 rounded-3xl border-0 bg-white p-6 shadow-[0_4px_30px_-10px_rgba(24,24,27,0.06)]">
            <div className="flex items-center justify-between">
              <Heading level="h2" className="text-base font-semibold text-[#1A1C20]">
                Pedidos Recentes
              </Heading>
              <Link
                to="/orders"
                className="text-xs font-medium text-[#2563EB] hover:underline"
              >
                Ver todos
              </Link>
            </div>

            {data?.recent_orders?.length ? (
              <div className="flex flex-col gap-2">
                {data.recent_orders.slice(0, 4).map((order) => (
                  <Link
                    key={order.id}
                    to={`/orders/${order.id}`}
                    className="flex items-center justify-between rounded-xl bg-[#F6F6F4] px-3.5 py-2.5 text-xs hover:bg-[#EFEFED]"
                  >
                    <div>
                      <span className="font-medium text-[#1A1C20] tabular-nums">
                        #{order.display_id ?? order.id.slice(-6)}
                      </span>
                      <span className="ml-2 text-[#5A606D]">
                        {order.email || "Cliente MyShop"}
                      </span>
                    </div>
                    <span className="font-semibold tabular-nums text-[#1A1C20]">
                      {formatAoaCurrency(order.total ?? 0)}
                    </span>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-2.5 rounded-2xl bg-[#F6F6F4] p-4 text-xs text-[#5A606D]">
                <CreditCard className="h-4 w-4 shrink-0" />
                <span>
                  Assim que os clientes concluírem o checkout AppyPay, os
                  pedidos aparecerão aqui.
                </span>
              </div>
            )}
          </Container>
        </div>
      </div>
    </div>
  )
}

export const config = defineRouteConfig({
  label: "Painel MyShop",
  icon: BuildingStorefront,
  rank: 1,
})

export default MyShopHubPage
