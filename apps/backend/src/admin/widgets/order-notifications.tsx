import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { DetailWidgetProps } from "@medusajs/framework/types"
import { toast } from "@medusajs/ui"
import { useMutation } from "@tanstack/react-query"
import { useState } from "react"
import {
  CheckCircle2,
  CreditCard,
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
  email?: string | null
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
  | "payment-reference"
  | "shipment-created"

type NotifyResponse = {
  ok: boolean
  channel: NotifyChannel
  template: NotifyTemplate
  recipient: string
  mode?: "live" | "logged"
  receipt_reference?: string
  sent_at?: string
}

const OrderNotificationsWidget = ({
  data: order,
}: DetailWidgetProps<AdminOrderSubset>) => {
  const registeredPhone =
    order.shipping_address?.phone?.trim() ||
    order.billing_address?.phone?.trim() ||
    ""
  const email = order.email?.trim() || ""

  const [editingPhone, setEditingPhone] = useState(false)
  const [phoneInput, setPhoneInput] = useState(registeredPhone)
  const [activeAction, setActiveAction] = useState<string | null>(null)
  const [lastReceipt, setLastReceipt] = useState<{
    recipient: string
    reference?: string
    mode: "live" | "logged"
    sentAt: string
  } | null>(null)

  const targetPhone = (editingPhone ? phoneInput : registeredPhone || phoneInput).trim()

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
        toast.success("Recibo por e-mail enviado via Resend.")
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
    template: "order-receipt" | "order-confirmation" | "payment-reference",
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
      title="Notificações e Comprovativo"
      description="Envie diretamente os detalhes completos da encomenda, comprovativo ou referência Multicaixa ao cliente via API do WhatsApp."
      action={
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="primary"
            disabled={notifyMutation.isPending}
            loading={activeAction === "whatsapp-receipt"}
            onClick={() => sendWhatsApp("order-receipt", "whatsapp-receipt")}
          >
            <Receipt className="h-3.5 w-3.5" />
            Enviar Comprovativo (WhatsApp)
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={!targetPhone || notifyMutation.isPending}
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
            disabled={!targetPhone || notifyMutation.isPending}
            loading={activeAction === "whatsapp-ref"}
            onClick={() => sendWhatsApp("payment-reference", "whatsapp-ref")}
          >
            <CreditCard className="h-3.5 w-3.5" />
            Referência
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={!email || notifyMutation.isPending}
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
      <div className="grid grid-cols-1 divide-y divide-[var(--border-base)] sm:grid-cols-2 sm:divide-x sm:divide-y-0">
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
            {email || "Sem e-mail registado"}
          </p>
        </div>
      </div>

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
