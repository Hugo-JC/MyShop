import { defineRouteConfig } from "@medusajs/admin-sdk"
import { useQuery } from "@tanstack/react-query"
import type { ColumnDef } from "@tanstack/react-table"
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Coins,
  CreditCard,
  Globe2,
  Home,
  Lock,
  MessageCircle,
  Package,
  PackagePlus,
  Palette,
  ShoppingBag,
  Sparkles,
  Store,
  Upload,
  type IconComponent,
} from "../../components/icons"
import { useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { DataTable } from "../../components/shared/data-table"
import { MoneyDisplay } from "../../components/shared/money-display"
import { ResourceCard } from "../../components/shared/resource-card"
import { StatusBadge } from "../../components/shared/status-badge"
import { Button } from "../../components/ui/button"
import { Skeleton } from "../../components/ui/skeleton"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select"
import { adminApi } from "../../lib/admin-api"
import {
  readActiveStoreId,
  setActiveStoreId,
  subscribeActiveStoreChange,
} from "../../lib/active-store"
import { resolveBundledAdminAssetUrl } from "../../lib/bundled-theme-assets"
import { STOREFRONT_BASE_URL } from "../../lib/design-tokens"
import type { OverviewOrderRow } from "../../lib/types"
import { formatDateTimePt } from "../../lib/utils"

const MyShopHubPage = () => {
  const [selectedStoreId, setSelectedStoreId] = useState<string>(() =>
    readActiveStoreId()
  )

  useEffect(() => {
    return subscribeActiveStoreChange((nextStoreId) => {
      setSelectedStoreId(nextStoreId)
    })
  }, [])

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["mystore-admin-overview", selectedStoreId || "all"],
    queryFn: () => adminApi.getOverview(selectedStoreId || undefined),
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
    ? `/themes?store=${activeStore.id}&mode=editor`
    : "/themes"

  const orderColumns = useMemo<ColumnDef<OverviewOrderRow, unknown>[]>(
    () => [
      {
        accessorKey: "display_id",
        header: "Pedido",
        cell: ({ row }) => (
          <Link
            to={`/orders/${row.original.id}`}
            className="font-mono text-[13px] font-semibold text-[var(--fg-base)] hover:text-[var(--myshop-brand)] tabular-nums"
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
            <p className="truncate font-medium text-[var(--fg-base)]">
              {row.original.customer_name || row.original.email || "Cliente MyShop"}
            </p>
            <p className="truncate text-[11.5px] text-[var(--fg-subtle)]">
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
            className="font-semibold text-[var(--fg-base)]"
          />
        ),
      },
    ],
    []
  )

  const activeCover = activeStore?.theme_id
    ? resolveBundledAdminAssetUrl(`/images/themes/${activeStore.theme_id}.jpg`)
    : null
  const isPublished = (activeStore?.published_revision ?? 0) > 0
  const pendingTasks = checklist.filter((c) => !c.done)
  const doneTasks = checklist.filter((c) => c.done)
  const recentOrders = (data?.recent_orders ?? []).slice(0, 5)

  const stats = [
    {
      id: "revenue",
      icon: Coins,
      label: "Vendas",
      value: (
        <MoneyDisplay
          amount={metrics?.gross_revenue_aoa ?? 0}
          currency="aoa"
          className="text-inherit"
        />
      ),
      to: "/analytics",
    },
    { id: "orders", icon: ShoppingBag, label: "Pedidos", value: metrics?.orders_total ?? 0, to: "/orders" },
    { id: "products", icon: Package, label: "Produtos", value: metrics?.products_total ?? 0, to: "/products" },
    {
      id: "stores",
      icon: Store,
      label: "Lojas ativas",
      value: `${metrics?.stores_active ?? 0}/${metrics?.stores_total ?? 0}`,
      to: "/settings/stores",
    },
  ]

  return (
    <div className="mx-auto flex w-full max-w-[960px] flex-col gap-10 pb-6">
      {isError && (
        <ResourceCard>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-[13px] text-[var(--myshop-danger)]">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>
                {error instanceof Error
                  ? error.message
                  : "Não foi possível sincronizar os dados reais da loja."}
              </span>
            </div>
            <Button variant="secondary" size="sm" onClick={() => refetch()}>
              Tentar novamente
            </Button>
          </div>
        </ResourceCard>
      )}
      {/* Status strip (reference: "Vendas bloqueadas · Desbloquear") */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-[13.5px] font-medium text-[var(--myshop-text-primary)]">
          <span
            className={`h-2 w-2 rounded-full ring-[3px] ${
              isPublished
                ? "bg-[var(--myshop-success-solid)] ring-[var(--myshop-success-subtle)]"
                : "bg-[var(--myshop-danger-solid)] ring-[var(--myshop-danger-subtle)]"
            }`}
            aria-hidden="true"
          />
          {isPublished ? "Loja online" : "Loja ainda não publicada"}
          {!isPublished && activeStore && (
            <Button asChild size="sm" variant="primary" className="ml-1 h-7">
              <Link to={themeEditorHref}>Publicar tema</Link>
            </Button>
          )}
        </div>

        {stores.length > 1 && (
          <div className="w-52">
            <Select
              value={activeStore?.id ?? ""}
              onValueChange={(value) => {
                setSelectedStoreId(value)
                setActiveStoreId(value)
              }}
            >
              <SelectTrigger aria-label="Selecionar loja">
                <SelectValue placeholder="Selecionar loja" />
              </SelectTrigger>
              <SelectContent>
                {stores.map((store) => (
                  <SelectItem key={store.id} value={store.id}>
                    {store.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      {/* Hero: storefront thumbnail + headline */}
      <section className="flex flex-col items-center gap-7 text-center">
        {isLoading ? (
          <Skeleton className="h-[184px] w-[320px] rounded-[22px]" />
        ) : (
          <a
            href={liveStorefrontUrl}
            target="_blank"
            rel="noreferrer"
            className="group relative block h-[184px] w-[320px] overflow-hidden rounded-[22px] bg-[var(--myshop-surface-subtle)] shadow-[var(--elevation-card-hover)] ring-[5px] ring-white transition-transform duration-200 hover:-translate-y-0.5"
            aria-label="Abrir montra"
          >
            {activeCover ? (
              <img src={activeCover} alt="" className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-[var(--fg-muted)]">
                <Store className="h-8 w-8" />
              </div>
            )}
            <span className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/55 to-transparent" />
            <span className="absolute bottom-2.5 left-2.5 inline-flex h-7 items-center gap-1.5 rounded-[9px] bg-black/55 px-2.5 text-[12px] font-medium text-white backdrop-blur-md">
              {isPublished ? <Globe2 className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
              {isPublished ? "Pública" : "Privada"}
            </span>
            <span className="absolute bottom-3 right-3 inline-flex h-6 w-6 items-center justify-center rounded-[8px] bg-white/90 text-[#1a1a1a] opacity-0 transition-opacity group-hover:opacity-100">
              <ArrowUpRight className="h-3.5 w-3.5" />
            </span>
          </a>
        )}

        <h1 className="font-display max-w-[620px] text-[26px] font-medium leading-[1.25] tracking-[-0.02em] text-[var(--myshop-text-strong)] sm:text-[28px]">
          {activeStore ? (
            <span className="underline decoration-dotted decoration-[var(--fg-muted)] decoration-2 underline-offset-[6px]">
              {activeStore.name}
            </span>
          ) : (
            "A sua loja"
          )}{" "}
          {pendingTasks.length === 0 ? "está pronta a vender" : "está a ganhar forma"}
          <br />O que deseja fazer a seguir?
        </h1>

        {/* Compact KPI strip */}
        <div className="grid w-full max-w-[720px] grid-cols-2 overflow-hidden rounded-[18px] bg-[var(--myshop-surface)] shadow-[var(--elevation-card-rest)] sm:grid-cols-4">
          {stats.map((stat, index) => {
            const Icon = stat.icon
            return (
              <Link
                key={stat.id}
                to={stat.to}
                className={`group flex items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[var(--myshop-surface-subtle)] ${
                  index > 0 ? "sm:border-l border-[var(--myshop-border)]" : ""
                } ${index % 2 === 1 ? "border-l border-[var(--myshop-border)] sm:border-l" : ""} ${
                  index > 1 ? "border-t border-[var(--myshop-border)] sm:border-t-0" : ""
                }`}
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[var(--myshop-surface-tonal)] text-[var(--myshop-text-primary)]">
                  <Icon className="h-4 w-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[12px] text-[var(--fg-subtle)]">{stat.label}</span>
                  <span className="font-display block truncate text-[15px] font-medium tabular-nums text-[var(--myshop-text-strong)]">
                    {isLoading ? "—" : stat.value}
                  </span>
                </span>
              </Link>
            )
          })}
        </div>
      </section>

      {/* Setup task cards (reference: "Adicione algo para vender") */}
      {checklist.length > 0 && (
        <section className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-[16px] font-medium text-[var(--myshop-text-strong)]">
              Próximos passos
            </h2>
            <span className="inline-flex items-center gap-1.5 rounded-[8px] bg-[var(--myshop-surface-tonal)] px-2 py-0.5 text-[12px] font-[550] text-[var(--fg-subtle)] tabular-nums">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {doneTasks.length} de {checklist.length}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[...pendingTasks, ...doneTasks].map((item) => {
              const Icon = TASK_ICONS[item.id] ?? Sparkles
              return (
                <Link
                  key={item.id}
                  to={item.href}
                  className="group flex flex-col rounded-[22px] bg-[var(--myshop-surface)] p-1.5 shadow-[var(--elevation-card-rest)] transition-shadow duration-200 hover:shadow-[var(--elevation-card-hover)]"
                >
                  <div className="relative flex h-[120px] items-center justify-center rounded-[17px] bg-gradient-to-b from-[var(--myshop-surface-subtle)] to-[var(--myshop-surface-hover)]">
                    <span className="flex h-14 w-14 items-center justify-center rounded-[16px] bg-[var(--myshop-surface)] text-[var(--myshop-text-primary)] shadow-[var(--elevation-card-rest)] transition-transform duration-200 group-hover:scale-105">
                      <Icon className="h-6 w-6" />
                    </span>
                    {item.done && (
                      <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-[8px] bg-[var(--myshop-success-subtle)] px-2 py-0.5 text-[11.5px] font-[550] text-[var(--myshop-success)]">
                        <Check className="h-3 w-3" />
                        Concluído
                      </span>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col gap-1 px-3 pb-3 pt-3">
                    <h3 className="font-display text-[14.5px] font-medium text-[var(--myshop-text-strong)]">
                      {item.label}
                    </h3>
                    <p className="text-[13px] leading-[1.45] text-[var(--fg-subtle)]">
                      {item.detail}
                    </p>
                    <span className="mt-auto inline-flex h-8 w-fit items-center gap-1.5 self-start rounded-[10px] bg-[var(--myshop-surface)] px-3 pt-0 text-[12.5px] font-[550] text-[var(--myshop-text-primary)] shadow-[var(--buttons-neutral)] [margin-top:max(12px,auto)] group-hover:bg-[var(--myshop-surface-subtle)]">
                      {item.done ? "Rever" : "Configurar"}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </Link>
              )
            })}
          </div>
        </section>
      )}

      {/* Recent orders: only when there is something to show */}
      {recentOrders.length > 0 && (
        <ResourceCard
          title="Pedidos recentes"
          action={
            <Button asChild size="sm" variant="ghost">
              <Link to="/orders">
                Ver todos
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          }
          noPadding
        >
          <DataTable data={recentOrders} columns={orderColumns} loading={isLoading} />
        </ResourceCard>
      )}
    </div>
  )
}

const TASK_ICONS: Record<string, IconComponent> = {
  "store-active": Store,
  "catalog-ready": PackagePlus,
  "theme-published": Palette,
  "tigris-storage": Upload,
  appypay: CreditCard,
  whatsapp: MessageCircle,
}

export const config = defineRouteConfig({
  label: "Início",
  icon: Home,
  rank: 1,
})

export default MyShopHubPage
