import { Link } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  Package,
  Plus,
  ShoppingBag,
  Store,
  TrendingUp,
} from "lucide-react"
import { MoneyDisplay } from "@/components/shared/money-display"
import { PageHeader } from "@/components/shared/page-header"
import { ResourceCard } from "@/components/shared/resource-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useAuth } from "@/context/auth-context"
import { adminApi } from "@/lib/sdk"
import { formatDate } from "@/lib/utils"

export function HomePage() {
  const { user, activeStoreName } = useAuth()

  const { data: overview, isLoading } = useQuery({
    queryKey: ["mystore-overview"],
    queryFn: () => adminApi.getOverview(),
  })

  const firstName = user?.first_name || "Operador"

  return (
    <div className="space-y-5">
      <PageHeader
        title={`Olá, ${firstName}`}
        subtitle={`Resumo operacional de ${activeStoreName}`}
        primaryAction={{
          label: "Adicionar produto",
          href: "/produtos/novo",
          icon: <Plus className="h-3.5 w-3.5" />,
        }}
        actions={
          <Button variant="secondary" asChild>
            <Link to="/pedidos">Ver pedidos</Link>
          </Button>
        }
      />

      {/* Core KPI Grid */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-border-base bg-surface p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between text-[12px] text-fg-subtle">
            <span>Receita bruta (AOA)</span>
            <TrendingUp className="h-4 w-4 text-fg-muted" strokeWidth={1.75} />
          </div>
          {isLoading ? (
            <Skeleton className="mt-2 h-7 w-28" />
          ) : (
            <p className="mt-1.5 text-[22px] font-semibold tracking-tight text-fg-base">
              <MoneyDisplay
                amount={overview?.metrics.gross_revenue_aoa ?? 0}
                currencyCode="aoa"
              />
            </p>
          )}
        </div>

        <div className="rounded-xl border border-border-base bg-surface p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between text-[12px] text-fg-subtle">
            <span>Total de pedidos</span>
            <ShoppingBag className="h-4 w-4 text-fg-muted" strokeWidth={1.75} />
          </div>
          {isLoading ? (
            <Skeleton className="mt-2 h-7 w-16" />
          ) : (
            <p className="mt-1.5 text-[22px] font-semibold tracking-tight text-fg-base tabular-nums">
              {overview?.metrics.orders_total ?? 0}
            </p>
          )}
        </div>

        <div className="rounded-xl border border-border-base bg-surface p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between text-[12px] text-fg-subtle">
            <span>Produtos no catálogo</span>
            <Package className="h-4 w-4 text-fg-muted" strokeWidth={1.75} />
          </div>
          {isLoading ? (
            <Skeleton className="mt-2 h-7 w-16" />
          ) : (
            <p className="mt-1.5 text-[22px] font-semibold tracking-tight text-fg-base tabular-nums">
              {overview?.metrics.products_total ?? 0}
            </p>
          )}
        </div>

        <div className="rounded-xl border border-border-base bg-surface p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between text-[12px] text-fg-subtle">
            <span>Lojas ativas</span>
            <Store className="h-4 w-4 text-fg-muted" strokeWidth={1.75} />
          </div>
          {isLoading ? (
            <Skeleton className="mt-2 h-7 w-16" />
          ) : (
            <p className="mt-1.5 text-[22px] font-semibold tracking-tight text-fg-base tabular-nums">
              {overview?.metrics.stores_active ?? 0} /{" "}
              {overview?.metrics.stores_total ?? 0}
            </p>
          )}
        </div>
      </div>

      {/* Activation Checklist Cards (3-column Shopify onboarding pattern) */}
      <ResourceCard
        title="Guia de configuração da loja"
        description="Passos essenciais para garantir que o checkout, catálogo e envios estão operacionais."
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {(overview?.checklist ?? []).map((item) => (
            <Link
              key={item.id}
              to={item.href}
              className="group flex flex-col justify-between rounded-xl border border-border-subtle bg-surface-subtle/40 p-3.5 hover:border-border-base hover:bg-surface-subtle transition-colors"
            >
              <div>
                <div className="flex items-center gap-2">
                  {item.done ? (
                    <CheckCircle2
                      className="h-4 w-4 shrink-0 text-[#0C5132]"
                      strokeWidth={2}
                    />
                  ) : (
                    <Circle
                      className="h-4 w-4 shrink-0 text-fg-muted"
                      strokeWidth={1.75}
                    />
                  )}
                  <h3 className="text-[13px] font-semibold text-fg-base">
                    {item.label}
                  </h3>
                </div>
                <p className="mt-1.5 text-[12px] text-fg-subtle leading-relaxed">
                  {item.detail}
                </p>
              </div>
              <span className="mt-3 inline-flex items-center gap-1 text-[12px] font-medium text-interactive group-hover:underline">
                {item.done ? "Rever configuração" : "Configurar agora"}
                <ArrowRight className="h-3 w-3" />
              </span>
            </Link>
          ))}
        </div>
      </ResourceCard>

      {/* Recent Orders */}
      <ResourceCard
        title="Pedidos recentes"
        noPadding
        headerAction={
          <Link
            to="/pedidos"
            className="text-[12px] font-medium text-interactive hover:underline"
          >
            Ver todos
          </Link>
        }
      >
        {isLoading ? (
          <div className="space-y-2 p-4">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
          </div>
        ) : overview?.recent_orders.length ? (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-border-subtle bg-surface-subtle/60 text-[11px] font-medium text-fg-subtle">
                  <th className="px-4 py-2.5">Pedido</th>
                  <th className="px-4 py-2.5">Data</th>
                  <th className="px-4 py-2.5">Cliente</th>
                  <th className="px-4 py-2.5">Pagamento</th>
                  <th className="px-4 py-2.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle text-[13px]">
                {overview.recent_orders.map((order) => (
                  <tr
                    key={order.id}
                    className="hover:bg-surface-subtle/70 transition-colors"
                  >
                    <td className="px-4 py-2.5 font-medium">
                      <Link
                        to={`/pedidos/${order.id}`}
                        className="text-fg-base hover:text-interactive hover:underline"
                      >
                        #{order.display_id ?? order.id.slice(-4)}
                      </Link>
                    </td>
                    <td className="px-4 py-2.5 text-[12px] text-fg-subtle">
                      {formatDate(order.created_at)}
                    </td>
                    <td className="px-4 py-2.5 text-fg-base">
                      {order.email || "—"}
                    </td>
                    <td className="px-4 py-2.5">
                      <StatusBadge
                        status={order.payment_status || order.status || "pending"}
                      />
                    </td>
                    <td className="px-4 py-2.5 text-right font-medium">
                      <MoneyDisplay
                        amount={order.total ?? 0}
                        currencyCode={order.currency_code || "aoa"}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-6 text-center text-[13px] text-fg-subtle">
            Ainda não existem pedidos registados nesta loja.
          </div>
        )}
      </ResourceCard>
    </div>
  )
}
