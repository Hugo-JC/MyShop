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
          : "Recibo por email enviado via Resend."
      )
    },
    onError: (err: Error) => {
      toast.error(err.message || "Não foi possível enviar a notificação.")
    },
  })

  const phone = order.shipping_address?.phone?.trim()
  const email = order.email?.trim()

  return (
    <Container className="rounded-2xl border-0 bg-white p-6 shadow-[0_4px_30px_-10px_rgba(24,24,27,0.06)]">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Heading
            level="h2"
            className="text-base font-semibold text-[#1A1C20]"
          >
            Notificações do Pedido (WhatsApp &amp; Resend)
          </Heading>
          <Text size="xsmall" className="mt-1 text-[#5A606D]">
            Reenvie rapidamente a confirmação ou os dados de Referência
            Multicaixa para o cliente.
          </Text>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="small"
            className="rounded-xl bg-[#1F2937] text-white hover:bg-[#111827]"
            disabled={!phone || notifyMutation.isPending}
            isLoading={notifyMutation.isPending}
            onClick={() =>
              notifyMutation.mutate({
                channel: "whatsapp",
                template: "order-confirmation",
              })
            }
          >
            Enviar WhatsApp ({phone || "sem telefone"})
          </Button>
          <Button
            size="small"
            variant="secondary"
            className="rounded-xl"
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
            className="rounded-xl"
            disabled={!email || notifyMutation.isPending}
            onClick={() =>
              notifyMutation.mutate({
                channel: "email",
                template: "order-confirmation",
              })
            }
          >
            Email Resend
          </Button>
        </div>
      </div>
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "order.details.after",
})

export default OrderNotificationsWidget
