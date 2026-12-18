import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { DetailWidgetProps } from "@medusajs/framework/types"
import { Button, Container, Heading, Text, toast } from "@medusajs/ui"
import { useMutation } from "@tanstack/react-query"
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
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
        <div>
          <Heading level="h2">Notificações do Pedido</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Reenvie a confirmação ou os dados de Referência Multicaixa via
            WhatsApp e Resend.
          </Text>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="small"
            variant="primary"
            disabled={!phone || notifyMutation.isPending}
            isLoading={notifyMutation.isPending}
            onClick={() =>
              notifyMutation.mutate({
                channel: "whatsapp",
                template: "order-confirmation",
              })
            }
          >
            Enviar WhatsApp
          </Button>
          <Button
            size="small"
            variant="secondary"
            disabled={!phone || notifyMutation.isPending}
            onClick={() =>
              notifyMutation.mutate({
                channel: "whatsapp",
                template: "payment-reference",
              })
            }
          >
            Enviar Referência
          </Button>
          <Button
            size="small"
            variant="secondary"
            disabled={!email || notifyMutation.isPending}
            onClick={() =>
              notifyMutation.mutate({
                channel: "email",
                template: "order-confirmation",
              })
            }
          >
            E-mail Resend
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 divide-y divide-ui-border-base sm:grid-cols-2 sm:divide-x sm:divide-y-0">
        <div className="px-6 py-3">
          <Text size="xsmall" className="text-ui-fg-muted">
            Telefone do cliente
          </Text>
          <Text size="small" weight="plus" className="mt-0.5 tabular-nums">
            {phone || "Sem telefone registado"}
          </Text>
        </div>
        <div className="px-6 py-3">
          <Text size="xsmall" className="text-ui-fg-muted">
            E-mail do pedido
          </Text>
          <Text size="small" weight="plus" className="mt-0.5">
            {email || "Sem e-mail registado"}
          </Text>
        </div>
      </div>
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "order.details.after",
})

export default OrderNotificationsWidget
