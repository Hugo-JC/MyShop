import { defineRouteConfig } from "@medusajs/admin-sdk"
import {
  ArrowUpRightOnBox,
  BuildingStorefront,
  CogSixTooth,
  CreditCard,
  ShoppingBag,
  Swatch,
  Tag,
} from "@medusajs/icons"
import {
  Badge,
  Button,
  Container,
  Heading,
  Select,
  StatusBadge,
  Table,
  Text,
} from "@medusajs/ui"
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

  const themeEditorHref = activeStore
    ? `/themes?store=${activeStore.id}`
    : "/themes"

  return (
    <div className="flex flex-col gap-y-3">
      <Container className="divide-y p-0">
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div>
            <Heading level="h1">Painel MyShop</Heading>
            <Text size="small" className="text-ui-fg-subtle">
              Resumo operacional em Kwanza (AOA), prontidão das lojas e acesso
              rápido ao editor de temas.
            </Text>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {stores.length > 0 && (
              <div className="w-52">
                <Select
                  size="small"
                  value={activeStore?.id ?? ""}
                  onValueChange={(value) => setSelectedStoreId(value)}
                >
                  <Select.Trigger>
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

            <Link to="/themes?tab=catalog">
              <Button size="small" variant="secondary">
                <Swatch />
                Catálogo de Temas
              </Button>
            </Link>

            <Link to={themeEditorHref}>
              <Button size="small" variant="primary">
                Editor de Temas
              </Button>
            </Link>

            <a href={liveStorefrontUrl} target="_blank" rel="noreferrer">
              <Button size="small" variant="secondary">
                Abrir Montra
                <ArrowUpRightOnBox />
              </Button>
            </a>
          </div>
        </div>

        <div className="grid grid-cols-1 divide-y divide-ui-border-base sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-y-0">
          <div className="px-6 py-4">
            <Text size="xsmall" className="text-ui-fg-muted">
              Volume Bruto Recente
            </Text>
            <Text className="mt-1 text-xl font-medium tabular-nums">
              {isLoading
                ? "—"
                : formatAoaCurrency(metrics?.gross_revenue_aoa ?? 0)}
            </Text>
          </div>

          <div className="px-6 py-4">
            <Text size="xsmall" className="text-ui-fg-muted">
              Pedidos Registados
            </Text>
            <Text className="mt-1 text-xl font-medium tabular-nums">
              {isLoading ? "—" : (metrics?.orders_total ?? 0)}
            </Text>
          </div>

          <div className="px-6 py-4">
            <Text size="xsmall" className="text-ui-fg-muted">
              Produtos no Catálogo
            </Text>
            <Text className="mt-1 text-xl font-medium tabular-nums">
              {isLoading ? "—" : (metrics?.products_total ?? 0)}
            </Text>
          </div>

          <div className="px-6 py-4">
            <Text size="xsmall" className="text-ui-fg-muted">
              Lojas Ativas / Total
            </Text>
            <Text className="mt-1 text-xl font-medium tabular-nums">
              {isLoading
                ? "—"
                : `${metrics?.stores_active ?? 0} / ${metrics?.stores_total ?? 0}`}
            </Text>
          </div>
        </div>
      </Container>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <Container className="divide-y p-0 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-4">
            <div>
              <Heading level="h2">Prontidão da Operação</Heading>
              <Text size="small" className="text-ui-fg-subtle">
                Estado da montra, pagamentos AppyPay, notificações e media.
              </Text>
            </div>
            <Badge size="small" color="grey" className="tabular-nums">
              {doneChecklistCount} de {checklist.length || 5} prontos
            </Badge>
          </div>

          <div className="divide-y divide-ui-border-base">
            {checklist.map((item) => (
              <Link
                key={item.id}
                to={item.href}
                className="hover:bg-ui-bg-subtle-hover flex items-center justify-between gap-4 px-6 py-3.5 transition-colors"
              >
                <div className="flex flex-col gap-0.5">
                  <div className="flex items-center gap-2">
                    <Text size="small" weight="plus">
                      {item.label}
                    </Text>
                    <StatusBadge color={item.done ? "green" : "grey"}>
                      {item.done ? "Pronto" : "Pendente"}
                    </StatusBadge>
                  </div>
                  <Text size="xsmall" className="text-ui-fg-subtle">
                    {item.detail}
                  </Text>
                </div>
                <span className="txt-compact-small-plus text-ui-fg-interactive shrink-0">
                  Configurar
                </span>
              </Link>
            ))}
          </div>
        </Container>

        <div className="flex flex-col gap-y-3 lg:col-span-5">
          <Container className="divide-y p-0">
            <div className="px-6 py-4">
              <Heading level="h2">Atalhos do Ecossistema</Heading>
            </div>
            <div className="grid grid-cols-2 divide-x divide-y divide-ui-border-base">
              <Link
                to="/orders"
                className="hover:bg-ui-bg-subtle-hover flex items-center gap-2.5 px-5 py-3.5 transition-colors"
              >
                <ShoppingBag className="text-ui-fg-subtle shrink-0" />
                <Text size="small" weight="plus">
                  Pedidos
                </Text>
              </Link>
              <Link
                to="/products"
                className="hover:bg-ui-bg-subtle-hover flex items-center gap-2.5 px-5 py-3.5 transition-colors"
              >
                <Tag className="text-ui-fg-subtle shrink-0" />
                <Text size="small" weight="plus">
                  Produtos
                </Text>
              </Link>
              <Link
                to="/settings/stores"
                className="hover:bg-ui-bg-subtle-hover flex items-center gap-2.5 px-5 py-3.5 transition-colors"
              >
                <BuildingStorefront className="text-ui-fg-subtle shrink-0" />
                <Text size="small" weight="plus">
                  Lojas (Configurações)
                </Text>
              </Link>
              <Link
                to="/settings/integrations"
                className="hover:bg-ui-bg-subtle-hover flex items-center gap-2.5 px-5 py-3.5 transition-colors"
              >
                <CogSixTooth className="text-ui-fg-subtle shrink-0" />
                <Text size="small" weight="plus">
                  Integrações
                </Text>
              </Link>
            </div>
          </Container>

          <Container className="divide-y p-0">
            <div className="flex items-center justify-between px-6 py-4">
              <Heading level="h2">Pedidos Recentes</Heading>
              <Link
                to="/orders"
                className="txt-compact-small-plus text-ui-fg-interactive hover:underline"
              >
                Ver todos
              </Link>
            </div>

            {data?.recent_orders?.length ? (
              <Table>
                <Table.Header>
                  <Table.Row>
                    <Table.HeaderCell>Pedido</Table.HeaderCell>
                    <Table.HeaderCell>Cliente</Table.HeaderCell>
                    <Table.HeaderCell className="text-right">
                      Total
                    </Table.HeaderCell>
                  </Table.Row>
                </Table.Header>
                <Table.Body>
                  {data.recent_orders.slice(0, 4).map((order) => (
                    <Table.Row key={order.id}>
                      <Table.Cell>
                        <Link
                          to={`/orders/${order.id}`}
                          className="txt-compact-small-plus text-ui-fg-base hover:text-ui-fg-interactive tabular-nums"
                        >
                          #{order.display_id ?? order.id.slice(-6)}
                        </Link>
                      </Table.Cell>
                      <Table.Cell>
                        <span className="txt-compact-small text-ui-fg-subtle block max-w-[160px] truncate">
                          {order.email || "Cliente MyShop"}
                        </span>
                      </Table.Cell>
                      <Table.Cell className="text-right">
                        <span className="txt-compact-small-plus tabular-nums">
                          {formatAoaCurrency(order.total ?? 0)}
                        </span>
                      </Table.Cell>
                    </Table.Row>
                  ))}
                </Table.Body>
              </Table>
            ) : (
              <div className="flex items-center gap-3 px-6 py-5">
                <CreditCard className="text-ui-fg-muted shrink-0" />
                <Text size="small" className="text-ui-fg-subtle">
                  Os pedidos concluídos aparecerão aqui automaticamente.
                </Text>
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
