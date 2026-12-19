import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { DetailWidgetProps } from "@medusajs/framework/types"
import { toast } from "@medusajs/ui"
import { useMutation } from "@tanstack/react-query"
import { CreditCard, Mail, MessageCircle } from "../components/icons"
import { ResourceCard } from "../components/shared/resource-card"
import { Button } from "../components/ui/button"
import { sdk } from "../lib/client"

type AdminOrderSubset = {
  id: string
  display_id?: number
  email?: string | null
  shipping_address?: {
    phone?: string | null
    first_name?: string | null
  } | null
}

const OrderNotificationsWidget = ({
  data: order,
}: DetailWidgetProps<AdminOrderSubset>) => {
  const notifyMutation = useMutation({
    mutationFn: (payload: {
      channel: "whatsapp" | "email"
      template: "order-confirmation" | "payment-reference" | "shipment-created"
    }) =>
      sdk.client.fetch(`/admin/mystore/orders/${order.id}/notify`, {
        method: "POST",
        body: payload,
      }),
    onSuccess: (_, vars) => {
      toast.success(
        vars.channel === "whatsapp"
          ? "Notificação WhatsApp enviada para o cliente."
          : "Recibo por e-mail enviado via Resend."
      )
    },
    onError: (err: Error) => {
      toast.error(err.message || "Não foi possível enviar a notificação.")
    },
  })

  const phone = order.shipping_address?.phone?.trim()
  const email = order.email?.trim()

  return (
    <ResourceCard
      title="Notificações do Pedido"
      description="Reenvie a confirmação ou os dados de Referência Multicaixa via WhatsApp e Resend."
      action={
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="primary"
            disabled={!phone || notifyMutation.isPending}
            loading={notifyMutation.isPending}
            onClick={() =>
              notifyMutation.mutate({
                channel: "whatsapp",
                template: "order-confirmation",
              })
            }
          >
            <MessageCircle className="h-3.5 w-3.5" />
            WhatsApp
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={!phone || notifyMutation.isPending}
            onClick={() =>
              notifyMutation.mutate({
                channel: "whatsapp",
                template: "payment-reference",
              })
            }
          >
            <CreditCard className="h-3.5 w-3.5" />
            Enviar Referência
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={!email || notifyMutation.isPending}
            onClick={() =>
              notifyMutation.mutate({
                channel: "email",
                template: "order-confirmation",
              })
            }
          >
            <Mail className="h-3.5 w-3.5" />
            E-mail Resend
          </Button>
        </div>
      }
      noPadding
    >
      <div className="grid grid-cols-1 divide-y divide-[var(--border-base)] sm:grid-cols-2 sm:divide-x sm:divide-y-0">
        <div className="px-5 py-3.5">
          <p className="text-[12px] font-medium text-[var(--fg-subtle)]">
            Telefone do cliente
          </p>
          <p className="mt-0.5 text-[13.5px] font-semibold text-[var(--fg-base)] tabular-nums">
            {phone || "Sem telefone registado"}
          </p>
        </div>
        <div className="px-5 py-3.5">
          <p className="text-[12px] font-medium text-[var(--fg-subtle)]">
            E-mail do pedido
          </p>
          <p className="mt-0.5 text-[13.5px] font-semibold text-[var(--fg-base)]">
            {email || "Sem e-mail registado"}
          </p>
        </div>
      </div>
    </ResourceCard>
  )
}

export const config = defineWidgetConfig({
  zone: "order.details",
})

export default OrderNotificationsWidget
