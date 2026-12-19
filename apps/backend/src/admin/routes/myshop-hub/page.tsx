import { defineRouteConfig } from "@medusajs/admin-sdk"
import { useQuery } from "@tanstack/react-query"
import type { ColumnDef } from "@tanstack/react-table"
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Circle,
  Globe2,
  Home,
  Package,
  Paintbrush,
  Percent,
  ShoppingBag,
  Store,
  Tag,
} from "lucide-react"
import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { DataTable } from "../../components/shared/data-table"
import { EmptyState } from "../../components/shared/empty-state"
import { MoneyDisplay } from "../../components/shared/money-display"
import { PageHeader } from "../../components/shared/page-header"
import { ResourceCard } from "../../components/shared/resource-card"
import { StatusBadge } from "../../components/shared/status-badge"
import { Button } from "../../components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select"
import { adminApi } from "../../lib/admin-api"
import { STOREFRONT_BASE_URL } from "../../lib/design-tokens"
import type { OverviewOrderRow } from "../../lib/types"
import { formatDateTimePt } from "../../lib/utils"

const MyShopHubPage = () => {
  const [selectedStoreId, setSelectedStoreId] = useState<string>("")

  const { data, isLoading } = useQuery({
    queryKey: ["mystore-admin-overview"],
    queryFn: () => adminApi.getOverview(),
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

  const orderColumns = useMemo<ColumnDef<OverviewOrderRow, unknown>[]>(
    () => [
      {
        accessorKey: "display_id",
        header: "Pedido",
        cell: ({ row }) => (
          <Link
            to={`/orders/${row.original.id}`}
            className="font-mono text-[13px] font-semibold text-[#303030] hover:text-[#005BD3] tabular-nums"
          >
            #{row.original.display_id}
          </Link>
        ),
      },
      {
        accessorKey: "customer_name",
        header: "Cliente",
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className="truncate font-medium text-[#303030]">
              {row.original.customer_name || row.original.email || "Cliente MyShop"}
            </p>
            <p className="truncate text-[11.5px] text-[#616161]">
              {row.original.shipping_city || "Angola"} ·{" "}
              {formatDateTimePt(row.original.created_at)}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "payment_status",
        header: "Pagamento",
        cell: ({ row }) => {
          const ps = row.original.payment_status
          const tone =
            ps === "captured"
              ? "green"
              : ps === "canceled" || ps === "refunded"
                ? "red"
                : "orange"
          const label =
            ps === "captured"
              ? "Pago"
              : ps === "canceled"
                ? "Cancelado"
                : ps === "refunded"
                  ? "Reembolsado"
                  : "Pendente"
          return <StatusBadge tone={tone}>{label}</StatusBadge>
        },
      },
      {
        accessorKey: "total",
        header: "Total",
        meta: { align: "right" },
        cell: ({ row }) => (
          <MoneyDisplay
            amount={row.original.total}
            currency={row.original.currency_code}
            className="font-semibold text-[#303030]"
          />
        ),
      },
    ],
    []
  )

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Início"
        subtitle="Resumo operacional em Kwanza (AOA), prontidão das lojas e acessos rápidos."
        secondaryActions={
          <div className="flex flex-wrap items-center gap-2">
            {stores.length > 0 && (
              <div className="w-52">
                <Select
                  value={activeStore?.id ?? ""}
                  onValueChange={(value) => setSelectedStoreId(value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecionar loja" />
                  </SelectTrigger>
                  <SelectContent>
                    {stores.map((store) => (
                      <SelectItem key={store.id} value={store.id}>
                        {store.name} (/{store.slug})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <Button asChild variant="secondary" size="md">
              <Link to="/themes?tab=catalog">
                <Paintbrush className="h-3.5 w-3.5" />
                Temas
              </Link>
            </Button>

            <Button asChild variant="secondary" size="md">
              <a href={liveStorefrontUrl} target="_blank" rel="noreferrer">
                Abrir Montra
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            </Button>
          </div>
        }
        primaryAction={
          <Button asChild variant="primary" size="md">
            <Link to={themeEditorHref}>Personalizar Tema</Link>
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <ResourceCard>
          <p className="text-[12px] font-medium text-[#616161]">
            Vendas brutas recentes
          </p>
          <div className="mt-1.5 text-[22px] font-semibold tracking-[-0.02em] text-[#303030]">
            {isLoading ? (
              "—"
            ) : (
              <MoneyDisplay amount={metrics?.gross_revenue_aoa ?? 0} />
            )}
          </div>
          <p className="mt-1 text-[11.5px] text-[#616161]">
            Pagamentos em Kwanza (AOA)
          </p>
        </ResourceCard>

        <ResourceCard>
          <p className="text-[12px] font-medium text-[#616161]">
            Pedidos registados
          </p>
          <p className="mt-1.5 text-[22px] font-semibold tracking-[-0.02em] text-[#303030] tabular-nums">
            {isLoading ? "—" : (metrics?.orders_total ?? 0)}
          </p>
          <p className="mt-1 text-[11.5px] text-[#616161]">
            Encomendas processadas e pendentes
          </p>
        </ResourceCard>

        <ResourceCard>
          <p className="text-[12px] font-medium text-[#616161]">
            Produtos no catálogo
          </p>
          <p className="mt-1.5 text-[22px] font-semibold tracking-[-0.02em] text-[#303030] tabular-nums">
            {isLoading ? "—" : (metrics?.products_total ?? 0)}
          </p>
          <p className="mt-1 text-[11.5px] text-[#616161]">
            Disponíveis nos canais ativos
          </p>
        </ResourceCard>

        <ResourceCard>
          <p className="text-[12px] font-medium text-[#616161]">
            Lojas ativas / Total
          </p>
          <p className="mt-1.5 text-[22px] font-semibold tracking-[-0.02em] text-[#303030] tabular-nums">
            {isLoading
              ? "—"
              : `${metrics?.stores_active ?? 0} / ${metrics?.stores_total ?? 0}`}
          </p>
          <p className="mt-1 text-[11.5px] text-[#616161]">
            {metrics?.stores_published ?? 0} montra(s) publicada(s)
          </p>
        </ResourceCard>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <ResourceCard
            title="Prontidão da Operação"
            description="Passos essenciais da loja, AppyPay, WhatsApp e armazenamento."
            action={
              <StatusBadge tone={doneChecklistCount === checklist.length ? "green" : "neutral"}>
                {doneChecklistCount} de {checklist.length || 5} prontos
              </StatusBadge>
            }
            noPadding
          >
            <div className="divide-y divide-[#EBEBEB]">
              {checklist.map((item) => (
                <Link
                  key={item.id}
                  to={item.href}
                  className="flex items-center justify-between gap-4 px-5 py-3.5 transition-colors hover:bg-[#F7F7F7]"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    {item.done ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0C5132]" />
                    ) : (
                      <Circle className="mt-0.5 h-4 w-4 shrink-0 text-[#8A8A8A]" />
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[13px] font-medium text-[#303030]">
                          {item.label}
                        </span>
                        <StatusBadge tone={item.done ? "green" : "neutral"} dot={false}>
                          {item.done ? "Pronto" : "Pendente"}
                        </StatusBadge>
                      </div>
                      <p className="mt-0.5 text-[12px] text-[#616161]">
                        {item.detail}
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 text-[12.5px] font-medium text-[#005BD3]">
                    Configurar
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </Link>
              ))}
            </div>
          </ResourceCard>
        </div>

        <div className="flex flex-col gap-4 lg:col-span-5">
          <ResourceCard title="Atalhos do Ecossistema" noPadding>
            <div className="grid grid-cols-2 divide-x divide-y divide-[#EBEBEB]">
              <Link
                to="/orders"
                className="flex items-center gap-2.5 px-4 py-3.5 text-[13px] font-medium text-[#303030] hover:bg-[#F7F7F7]"
              >
                <ShoppingBag className="h-4 w-4 text-[#616161]" />
                <span>Pedidos</span>
              </Link>
              <Link
                to="/products/catalog-studio"
                className="flex items-center gap-2.5 px-4 py-3.5 text-[13px] font-medium text-[#303030] hover:bg-[#F7F7F7]"
              >
                <Tag className="h-4 w-4 text-[#616161]" />
                <span>Estúdio &amp; Estoque</span>
              </Link>
              <Link
                to="/analytics"
                className="flex items-center gap-2.5 px-4 py-3.5 text-[13px] font-medium text-[#303030] hover:bg-[#F7F7F7]"
              >
                <BarChart3 className="h-4 w-4 text-[#616161]" />
                <span>Análises</span>
              </Link>
              <Link
                to="/markets"
                className="flex items-center gap-2.5 px-4 py-3.5 text-[13px] font-medium text-[#303030] hover:bg-[#F7F7F7]"
              >
                <Globe2 className="h-4 w-4 text-[#616161]" />
                <span>Mercados</span>
              </Link>
              <Link
                to="/promotions/discounts-studio"
                className="flex items-center gap-2.5 px-4 py-3.5 text-[13px] font-medium text-[#303030] hover:bg-[#F7F7F7]"
              >
                <Percent className="h-4 w-4 text-[#616161]" />
                <span>Descontos</span>
              </Link>
              <Link
                to="/settings/stores"
                className="flex items-center gap-2.5 px-4 py-3.5 text-[13px] font-medium text-[#303030] hover:bg-[#F7F7F7]"
              >
                <Store className="h-4 w-4 text-[#616161]" />
                <span>Lojas Multi-Tenant</span>
              </Link>
            </div>
          </ResourceCard>

          <ResourceCard
            title="Pedidos Recentes"
            action={
              <Link
                to="/orders"
                className="text-[12.5px] font-medium text-[#005BD3] hover:underline"
              >
                Ver todos
              </Link>
            }
            noPadding
          >
            <DataTable
              data={(data?.recent_orders ?? []).slice(0, 4)}
              columns={orderColumns}
              loading={isLoading}
              emptyState={
                <EmptyState
                  icon={<Package className="h-5 w-5" />}
                  title="Sem pedidos recentes"
                  description="As novas encomendas em Kwanza aparecerão aqui."
                />
              }
            />
          </ResourceCard>
        </div>
      </div>
    </div>
  )
}

export const config = defineRouteConfig({
  label: "Início",
  icon: Home,
  rank: 1,
})

export default MyShopHubPage
