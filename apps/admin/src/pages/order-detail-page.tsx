import { useState } from "react"
import { Link, useParams } from "react-router-dom"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  CheckCircle2,
  CreditCard,
  Mail,
  MessageCircle,
  Package,
  Truck,
  XCircle,
} from "lucide-react"
import { toast } from "sonner"
import { ConfirmDialog } from "@/components/shared/confirm-dialog"
import { MoneyDisplay } from "@/components/shared/money-display"
import { PageHeader } from "@/components/shared/page-header"
import { ResourceCard } from "@/components/shared/resource-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { adminApi } from "@/lib/sdk"
import { formatDate } from "@/lib/utils"

export function OrderDetailPage() {
  const { id } = useParams<{ id: string }>()
  const queryClient = useQueryClient()
  const [confirmCancel, setConfirmCancel] = useState(false)

  const { data: order, isLoading } = useQuery({
    queryKey: ["order", id],
    queryFn: () => adminApi.getOrder(id!),
    enabled: Boolean(id),
  })

  const invalidateOrder = () => {
    queryClient.invalidateQueries({ queryKey: ["order", id] })
    queryClient.invalidateQueries({ queryKey: ["orders"] })
    queryClient.invalidateQueries({ queryKey: ["mystore-overview"] })
  }

  const captureMutation = useMutation({
    mutationFn: () => adminApi.captureOrderPayment(id!),
    onSuccess: () => {
      invalidateOrder()
      toast.success("Pagamento marcado como capturado.")
    },
    onError: () => toast.error("Não foi possível capturar o pagamento."),
  })

  const fulfillMutation = useMutation({
    mutationFn: () => adminApi.fulfillOrder(id!),
    onSuccess: () => {
      invalidateOrder()
      toast.success("Envio criado e marcado como despachado.")
    },
    onError: () => toast.error("Não foi possível criar o envio."),
  })

  const cancelMutation = useMutation({
    mutationFn: () => adminApi.cancelOrder(id!),
    onSuccess: () => {
      invalidateOrder()
      setConfirmCancel(false)
      toast.success("Pedido cancelado.")
    },
    onError: () => toast.error("Falha ao cancelar pedido."),
  })

  const notifyMutation = useMutation({
    mutationFn: (channel: "whatsapp" | "email") =>
      adminApi.notifyOrder(id!, channel, "order_update"),
    onSuccess: (_, channel) => {
      invalidateOrder()
      toast.success(
        channel === "whatsapp"
          ? "Notificação WhatsApp enviada para o cliente."
          : "Email transacional enviado para o cliente."
      )
    },
    onError: () => toast.error("Não foi possível enviar a notificação."),
  })

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-56" />
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <Skeleton className="h-80 lg:col-span-2" />
          <Skeleton className="h-80" />
        </div>
      </div>
    )
  }

  if (!order) {
    return (
      <div className="space-y-4">
        <PageHeader title="Pedido não encontrado" backHref="/pedidos" />
        <ResourceCard>
          <p className="text-[13px] text-fg-subtle">
            O pedido solicitado não existe ou foi removido.
          </p>
        </ResourceCard>
      </div>
    )
  }

  const customerName =
    [order.customer?.first_name, order.customer?.last_name]
      .filter(Boolean)
      .join(" ") || order.email

  return (
    <div>
      <PageHeader
        title={`#${order.display_id}`}
        subtitle={`${formatDate(order.created_at)} · ${order.sales_channel?.name || "Loja Virtual"}`}
        backHref="/pedidos"
        backLabel="Voltar para Pedidos"
        badge={
          <div className="flex items-center gap-1.5">
            <StatusBadge status={order.payment_status} />
            <StatusBadge status={order.fulfillment_status} />
            {order.status === "canceled" ? (
              <StatusBadge status="canceled" />
            ) : null}
          </div>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={notifyMutation.isPending}
              onClick={() => notifyMutation.mutate("whatsapp")}
            >
              <MessageCircle className="h-3.5 w-3.5" />
              Notificar WhatsApp
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={notifyMutation.isPending}
              onClick={() => notifyMutation.mutate("email")}
            >
              <Mail className="h-3.5 w-3.5" />
              Reenviar Email
            </Button>
            {order.status !== "canceled" ? (
              <Button
                type="button"
                variant="outlineDanger"
                onClick={() => setConfirmCancel(true)}
              >
                <XCircle className="h-3.5 w-3.5" />
                Cancelar pedido
              </Button>
            ) : null}
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Left Main 2/3 */}
        <div className="space-y-5 lg:col-span-2">
          {/* Items & Fulfillment */}
          <ResourceCard
            title={
              <div className="flex items-center gap-2">
                <Truck className="h-4 w-4 text-fg-subtle" />
                <span>Itens do pedido</span>
                <StatusBadge status={order.fulfillment_status} />
              </div>
            }
            footer={
              order.status !== "canceled" &&
              order.fulfillment_status === "not_fulfilled" ? (
                <div className="flex items-center justify-between">
                  <span>Pronto para preparar e despachar do armazém.</span>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    disabled={fulfillMutation.isPending}
                    onClick={() => fulfillMutation.mutate()}
                  >
                    <Truck className="h-3.5 w-3.5" />
                    {fulfillMutation.isPending
                      ? "A processar..."
                      : "Marcar como enviado"}
                  </Button>
                </div>
              ) : undefined
            }
          >
            <div className="divide-y divide-border-subtle">
              {order.items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border-base bg-surface-subtle">
                      <Package className="h-4 w-4 text-fg-muted" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-medium text-fg-base">
                        {item.title}
                      </p>
                      <p className="text-[12px] text-fg-subtle">
                        {item.variant_title || "Padrão"}
                        {item.sku ? ` · SKU ${item.sku}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 text-[13px] shrink-0">
                    <span className="tabular-nums text-fg-subtle">
                      <MoneyDisplay
                        amount={item.unit_price}
                        currencyCode={order.currency_code}
                      />{" "}
                      × {item.quantity}
                    </span>
                    <span className="font-medium text-fg-base">
                      <MoneyDisplay
                        amount={item.total}
                        currencyCode={order.currency_code}
                      />
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </ResourceCard>

          {/* Payment Breakdown */}
          <ResourceCard
            title={
              <div className="flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-fg-subtle" />
                <span>Resumo financeiro</span>
                <StatusBadge status={order.payment_status} />
              </div>
            }
            footer={
              order.status !== "canceled" &&
              order.payment_status !== "captured" ? (
                <div className="flex items-center justify-between">
                  <span>Aguarda confirmação ou captura manual do valor.</span>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    disabled={captureMutation.isPending}
                    onClick={() => captureMutation.mutate()}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {captureMutation.isPending
                      ? "A capturar..."
                      : "Marcar como pago"}
                  </Button>
                </div>
              ) : undefined
            }
          >
            <div className="space-y-2 text-[13px]">
              <div className="flex justify-between text-fg-subtle">
                <span>Subtotal ({order.items.length} itens)</span>
                <MoneyDisplay
                  amount={order.subtotal}
                  currencyCode={order.currency_code}
                />
              </div>
              {order.discount_total > 0 ? (
                <div className="flex justify-between text-[#0C5132]">
                  <span>Descontos aplicados</span>
                  <span>
                    -
                    <MoneyDisplay
                      amount={order.discount_total}
                      currencyCode={order.currency_code}
                    />
                  </span>
                </div>
              ) : null}
              <div className="flex justify-between text-fg-subtle">
                <span>Entrega / Frete</span>
                <MoneyDisplay
                  amount={order.shipping_total}
                  currencyCode={order.currency_code}
                />
              </div>
              <div className="flex justify-between text-fg-subtle">
                <span>Impostos (IVA)</span>
                <MoneyDisplay
                  amount={order.tax_total}
                  currencyCode={order.currency_code}
                />
              </div>
              <div className="flex justify-between border-t border-border-subtle pt-2.5 text-[14px] font-semibold text-fg-base">
                <span>Total</span>
                <MoneyDisplay
                  amount={order.total}
                  currencyCode={order.currency_code}
                />
              </div>
            </div>
          </ResourceCard>

          {/* Timeline */}
          <ResourceCard title="Linha temporal">
            {order.timeline?.length ? (
              <div className="space-y-3">
                {order.timeline.map((event) => (
                  <div
                    key={event.id}
                    className="flex items-start justify-between gap-3 border-l-2 border-border-base pl-3"
                  >
                    <p className="text-[13px] text-fg-base">{event.message}</p>
                    <span className="shrink-0 text-[11px] text-fg-muted">
                      {formatDate(event.created_at)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[12px] text-fg-subtle">
                Sem eventos adicionais registados.
              </p>
            )}
          </ResourceCard>
        </div>

        {/* Right Sidebar 1/3 */}
        <div className="space-y-5">
          <ResourceCard title="Cliente">
            <div className="space-y-1.5 text-[13px]">
              {order.customer_id ? (
                <Link
                  to={`/clientes/${order.customer_id}`}
                  className="font-medium text-interactive hover:underline"
                >
                  {customerName}
                </Link>
              ) : (
                <p className="font-medium text-fg-base">{customerName}</p>
              )}
              <p className="text-fg-subtle">{order.email}</p>
              {order.customer?.phone ? (
                <p className="text-fg-subtle">{order.customer.phone}</p>
              ) : null}
            </div>
          </ResourceCard>

          <ResourceCard title="Morada de entrega">
            {order.shipping_address ? (
              <div className="space-y-1 text-[13px] text-fg-subtle leading-relaxed">
                <p className="font-medium text-fg-base">
                  {[
                    order.shipping_address.first_name,
                    order.shipping_address.last_name,
                  ]
                    .filter(Boolean)
                    .join(" ")}
                </p>
                <p>{order.shipping_address.address_1}</p>
                <p>
                  {[
                    order.shipping_address.city,
                    order.shipping_address.province,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </p>
                <p className="uppercase">
                  {order.shipping_address.country_code || "AO"}
                </p>
                {order.shipping_address.phone ? (
                  <p>{order.shipping_address.phone}</p>
                ) : null}
              </div>
            ) : (
              <p className="text-[12px] text-fg-muted">
                Sem morada de entrega associada.
              </p>
            )}
          </ResourceCard>

          <ResourceCard title="Notas do pedido">
            <p className="text-[13px] text-fg-subtle">
              {order.notes || "Sem observações para este pedido."}
            </p>
          </ResourceCard>
        </div>
      </div>

      <ConfirmDialog
        open={confirmCancel}
        onOpenChange={setConfirmCancel}
        title={`Cancelar pedido #${order.display_id}?`}
        description="Esta ação marca o pedido como cancelado e interrompe o processamento."
        confirmLabel="Cancelar pedido"
        destructive
        loading={cancelMutation.isPending}
        onConfirm={() => cancelMutation.mutate()}
      />
    </div>
  )
}
