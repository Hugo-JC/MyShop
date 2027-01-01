import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { DetailWidgetProps } from "@medusajs/framework/types"
import { toast } from "@medusajs/ui"
import { useMutation } from "@tanstack/react-query"
import { useState } from "react"
import {
  BadgeCheck,
  CheckCircle2,
  Mail,
  MessageCircle,
  Pencil,
  Receipt,
} from "../components/icons"
import { ResourceCard } from "../components/shared/resource-card"
import { Button } from "../components/ui/button"
import { sdk } from "../lib/client"

type AdminOrderSubset = {
  id: string
  display_id?: number
  status?: string | null
  payment_status?: string | null
  fulfillment_status?: string | null
  email?: string | null
  metadata?: Record<string, unknown> | null
  shipping_address?: {
    phone?: string | null
    first_name?: string | null
  } | null
  billing_address?: {
    phone?: string | null
  } | null
}

type NotifyChannel = "whatsapp" | "email"
type NotifyTemplate =
  | "order-confirmation"
  | "order-receipt"
  | "shipment-created"
  | "order-completed"

type NotifyResponse = {
  ok: boolean
  channel: NotifyChannel
  template: NotifyTemplate
  recipient: string
  mode?: "live" | "logged"
  receipt_reference?: string
  sent_at?: string
}

type CompleteFlowResponse = {
  ok: boolean
  order_id: string
  display_id: number | string | null
  already_completed: boolean
  steps_executed: string[]
  status: string
  payment_status: string
  fulfillment_status: string
  completed_at: string
  label: string
}

const OrderNotificationsWidget = ({
  data: order,
}: DetailWidgetProps<AdminOrderSubset>) => {
  const registeredPhone =
    order.shipping_address?.phone?.trim() ||
    order.billing_address?.phone?.trim() ||
    ""
  const rawEmail = order.email?.trim() || ""
  const email = rawEmail.endsWith(".myshop.local") ? "" : rawEmail

  const isWhatsAppOrder =
    String(order.metadata?.order_channel ?? "").toLowerCase() === "whatsapp"
  const deliveryNotes =
    typeof order.metadata?.delivery_notes === "string"
      ? order.metadata.delivery_notes.trim()
      : ""

  const [completedState, setCompletedState] = useState<{
    status: string
    paymentStatus: string
    fulfillmentStatus: string
  }>({
    status: String(order.status ?? "pending"),
    paymentStatus: String(order.payment_status ?? "awaiting"),
    fulfillmentStatus: String(order.fulfillment_status ?? "not_fulfilled"),
  })

  const [editingPhone, setEditingPhone] = useState(false)
  const [phoneInput, setPhoneInput] = useState(registeredPhone)
  const [activeAction, setActiveAction] = useState<string | null>(null)
  const [lastReceipt, setLastReceipt] = useState<{
    recipient: string
    reference?: string
    mode: "live" | "logged"
    sentAt: string
  } | null>(null)

  const targetPhone = (
    editingPhone ? phoneInput : registeredPhone || phoneInput
  ).trim()

  const isCanceled =
    completedState.status === "canceled" || completedState.status === "cancelled"
  const isCompletedAndPaid =
    completedState.status === "completed" &&
    (completedState.paymentStatus === "captured" ||
      completedState.fulfillmentStatus === "delivered")

  const completeFlowMutation = useMutation({
    mutationFn: async (): Promise<CompleteFlowResponse> => {
      setActiveAction("complete-flow")
      return sdk.client.fetch<CompleteFlowResponse>(
        `/admin/mystore/orders/${order.id}/complete-flow`,
        {
          method: "POST",
          body: { notify_customer: true },
        }
      )
    },
    onSuccess: (res) => {
      setCompletedState({
        status: res.status || "completed",
        paymentStatus: res.payment_status || "captured",
        fulfillmentStatus: res.fulfillment_status || "delivered",
      })
      if (res.already_completed) {
        toast.info("Este pedido já estava concluído (Entregue e Pago).")
      } else {
        toast.success(
          "Pedido concluído automaticamente como Entregue e Pago."
        )
      }
    },
    onError: (err: Error) => {
      toast.error(
        err.message || "Não foi possível concluir o fluxo automático do pedido."
      )
    },
    onSettled: () => {
      setActiveAction(null)
    },
  })

  const notifyMutation = useMutation({
    mutationFn: async (payload: {
      channel: NotifyChannel
      template: NotifyTemplate
      to?: string
      actionKey: string
    }): Promise<NotifyResponse> => {
      setActiveAction(payload.actionKey)
      return sdk.client.fetch<NotifyResponse>(
        `/admin/mystore/orders/${order.id}/notify`,
        {
          method: "POST",
          body: {
            channel: payload.channel,
            template: payload.template,
            ...(payload.to ? { to: payload.to } : {}),
          },
        }
      )
    },
    onSuccess: (res, vars) => {
      const mode = res?.mode ?? "live"
      if (vars.template === "order-receipt" && vars.channel === "whatsapp") {
        setLastReceipt({
          recipient: res?.recipient || vars.to || targetPhone,
          reference: res?.receipt_reference,
          mode,
          sentAt: res?.sent_at || new Date().toISOString(),
        })
        setEditingPhone(false)
        if (mode === "logged") {
          toast.info(
            "Comprovativo gerado e registado. Configure WHATSAPP_ACCESS_TOKEN e WHATSAPP_PHONE_NUMBER_ID para envio direto pela API da Meta."
          )
        } else {
          toast.success(
            "Detalhes e comprovativo enviados ao cliente via API do WhatsApp."
          )
        }
        return
      }

      if (vars.channel === "whatsapp") {
        if (mode === "logged") {
          toast.info(
            "Notificação WhatsApp registada (modo local — faltam credenciais da API da Meta)."
          )
        } else {
          toast.success("Notificação WhatsApp enviada para o cliente.")
        }
      } else {
        toast.success("Notificação enviada por e-mail via Resend.")
      }
    },
    onError: (err: Error) => {
      toast.error(err.message || "Não foi possível enviar a notificação.")
    },
    onSettled: () => {
      setActiveAction(null)
    },
  })

  const sendWhatsApp = (
    template: "order-receipt" | "order-confirmation" | "order-completed",
    actionKey: string
  ) => {
    if (!targetPhone) {
      setEditingPhone(true)
      toast.error("Indique o número de WhatsApp do cliente antes de enviar.")
      return
    }
    notifyMutation.mutate({
      channel: "whatsapp",
      template,
      to: targetPhone !== registeredPhone ? targetPhone : undefined,
      actionKey,
    })
  }

  return (
    <ResourceCard
      title="Fluxo WhatsApp e Conclusão do Pedido"
      description="Conclua automaticamente o pedido como Entregue e Pago ou envie confirmação e comprovativo ao cliente."
      action={
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="primary"
            disabled={
              isCanceled ||
              isCompletedAndPaid ||
              notifyMutation.isPending ||
              completeFlowMutation.isPending
            }
            loading={activeAction === "complete-flow"}
            onClick={() => completeFlowMutation.mutate()}
          >
            <BadgeCheck className="h-3.5 w-3.5" />
            {isCompletedAndPaid
              ? "Entregue e Pago"
              : "Concluir Pedido (Entregue e Pago)"}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={notifyMutation.isPending || completeFlowMutation.isPending}
            loading={activeAction === "whatsapp-receipt"}
            onClick={() => sendWhatsApp("order-receipt", "whatsapp-receipt")}
          >
            <Receipt className="h-3.5 w-3.5" />
            Comprovativo
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={
              !targetPhone ||
              notifyMutation.isPending ||
              completeFlowMutation.isPending
            }
            loading={activeAction === "whatsapp-confirm"}
            onClick={() =>
              sendWhatsApp("order-confirmation", "whatsapp-confirm")
            }
          >
            <MessageCircle className="h-3.5 w-3.5" />
            Confirmação
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={
              !email ||
              notifyMutation.isPending ||
              completeFlowMutation.isPending
            }
            loading={activeAction === "email-confirm"}
            onClick={() =>
              notifyMutation.mutate({
                channel: "email",
                template: "order-confirmation",
                actionKey: "email-confirm",
              })
            }
          >
            <Mail className="h-3.5 w-3.5" />
            E-mail
          </Button>
        </div>
      }
      noPadding
    >
      <div className="grid grid-cols-1 divide-y divide-[var(--border-base)] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="px-5 py-3.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[12px] font-medium text-[var(--fg-subtle)]">
              WhatsApp do cliente
            </p>
            <button
              type="button"
              className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--fg-muted)] transition-colors hover:text-[var(--fg-base)]"
              onClick={() => {
                setEditingPhone((prev) => !prev)
                if (!editingPhone && !phoneInput) {
                  setPhoneInput(registeredPhone)
                }
              }}
            >
              <Pencil className="h-3 w-3" />
              {editingPhone ? "Cancelar" : registeredPhone ? "Alterar" : "Definir"}
            </button>
          </div>
          {editingPhone ? (
            <div className="mt-1.5 flex items-center gap-2">
              <input
                type="tel"
                inputMode="tel"
                aria-label="Número de WhatsApp do cliente"
                placeholder="Ex: 923456789 ou +244923456789"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                className="h-8 w-full rounded-md border border-[var(--border-base)] bg-[var(--bg-base)] px-2.5 text-[13px] text-[var(--fg-base)] tabular-nums focus:border-[var(--fg-base)] focus:outline-none"
              />
            </div>
          ) : (
            <p className="mt-0.5 text-[13.5px] font-semibold text-[var(--fg-base)] tabular-nums">
              {targetPhone || "Sem telefone registado"}
            </p>
          )}
        </div>
        <div className="px-5 py-3.5">
          <p className="text-[12px] font-medium text-[var(--fg-subtle)]">
            E-mail do pedido
          </p>
          <p className="mt-0.5 text-[13.5px] font-semibold text-[var(--fg-base)]">
            {email || "Não informado"}
          </p>
        </div>
        <div className="px-5 py-3.5">
          <p className="text-[12px] font-medium text-[var(--fg-subtle)]">
            Canal e Estado
          </p>
          <p className="mt-0.5 text-[13.5px] font-semibold text-[var(--fg-base)]">
            {isWhatsAppOrder ? "WhatsApp" : "Loja Online"} •{" "}
            {isCompletedAndPaid
              ? "Entregue e Pago"
              : isCanceled
                ? "Cancelado"
                : "Por concluir"}
          </p>
        </div>
      </div>

      {deliveryNotes ? (
        <div className="border-t border-[var(--border-base)] px-5 py-3 text-[12.5px] text-[var(--fg-muted)]">
          <strong className="font-semibold text-[var(--fg-base)]">
            Notas de entrega:
          </strong>{" "}
          {deliveryNotes}
        </div>
      ) : null}

      {lastReceipt ? (
        <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-base)] px-5 py-3 text-[12.5px] text-[var(--fg-muted)]">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
          <span>
            Último comprovativo{" "}
            {lastReceipt.reference ? (
              <strong className="font-semibold text-[var(--fg-base)]">
                {lastReceipt.reference}
              </strong>
            ) : null}{" "}
            {lastReceipt.mode === "logged"
              ? "registado (modo local)"
              : "enviado via API do WhatsApp"}{" "}
            para{" "}
            <strong className="font-semibold text-[var(--fg-base)] tabular-nums">
              {lastReceipt.recipient}
            </strong>
            .
          </span>
        </div>
      ) : null}
    </ResourceCard>
  )
}

export const config = defineWidgetConfig({
  zone: "order.details",
})

export default OrderNotificationsWidget
