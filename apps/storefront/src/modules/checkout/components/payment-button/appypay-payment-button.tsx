"use client"

import { isAppyPayGpo, isAppyPayRef } from "@lib/constants"
import { placeOrder } from "@lib/data/cart"
import { Check } from "@medusajs/icons"
import { HttpTypes } from "@medusajs/types"
import { Button, Text } from "@modules/common/components/ui"
import React, { useState } from "react"
import ErrorMessage from "../error-message"

type AppyPayPaymentButtonProps = {
  cart: HttpTypes.StoreCart
  notReady: boolean
  "data-testid"?: string
}

const AppyPayPaymentButton: React.FC<AppyPayPaymentButtonProps> = ({
  cart,
  notReady,
  "data-testid": dataTestId,
}) => {
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [copiedRef, setCopiedRef] = useState(false)

  const paymentSession = cart.payment_collection?.payment_sessions?.find(
    (s) => s.status === "pending"
  ) ?? cart.payment_collection?.payment_sessions?.[0]

  const isGpo = isAppyPayGpo(paymentSession?.provider_id)
  const isRef = isAppyPayRef(paymentSession?.provider_id)
  const sessionData = (paymentSession?.data ?? {}) as Record<string, unknown>
  const phoneMasked =
    typeof sessionData.phone_masked === "string"
      ? sessionData.phone_masked
      : undefined
  const reference = sessionData.reference as
    | { entity?: string; referenceNumber?: string; expiresAt?: string }
    | undefined

  const handlePlaceOrder = async () => {
    setSubmitting(true)
    setErrorMessage(null)
    try {
      await placeOrder()
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Não foi possível confirmar o pagamento AppyPay."
      )
      setSubmitting(false)
    }
  }

  const handleCopyReference = async () => {
    if (!reference?.referenceNumber) return
    try {
      await navigator.clipboard.writeText(reference.referenceNumber)
      setCopiedRef(true)
      setTimeout(() => setCopiedRef(false), 2000)
    } catch {
      setCopiedRef(false)
    }
  }

  return (
    <div className="flex flex-col gap-y-4">
      {isGpo && (
        <div
          className="rounded-2xl bg-[#F6F6F4] p-4 text-[#1A1C20]"
          data-testid="appypay-gpo-summary"
        >
          <Text className="text-sm font-medium text-[#1A1C20]">
            Multicaixa Express (AppyPay)
          </Text>
          <Text className="mt-1 text-xs leading-relaxed text-[#5A606D]">
            {phoneMasked
              ? `Será enviado um pedido de confirmação de 90 segundos para o telemóvel ${phoneMasked}.`
              : "Ao confirmar, receberá a notificação push na sua aplicação Multicaixa Express."}
          </Text>
        </div>
      )}

      {isRef && (
        <div
          className="rounded-2xl bg-[#F6F6F4] p-4 text-[#1A1C20]"
          data-testid="appypay-ref-summary"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <Text className="text-sm font-medium text-[#1A1C20]">
                Pagamento por Referência (AppyPay)
              </Text>
              <Text className="mt-1 text-xs text-[#5A606D]">
                Entidade:{" "}
                <strong className="tabular-nums text-[#1A1C20]">
                  {reference?.entity || "00191"}
                </strong>{" "}
                · Referência:{" "}
                <strong className="tabular-nums text-[#1A1C20]">
                  {reference?.referenceNumber || "Gerada na confirmação"}
                </strong>
              </Text>
            </div>
            {reference?.referenceNumber && (
              <button
                type="button"
                onClick={handleCopyReference}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-medium text-[#1A1C20] transition hover:bg-[#EAEAE6]"
              >
                {copiedRef && <Check className="h-3.5 w-3.5 text-[#059669]" />}
                <span>{copiedRef ? "Copiada" : "Copiar"}</span>
              </button>
            )}
          </div>
        </div>
      )}

      <Button
        disabled={notReady}
        isLoading={submitting}
        onClick={handlePlaceOrder}
        size="large"
        data-testid={dataTestId || "submit-order-button"}
      >
        {isGpo
          ? "Pagar com Multicaixa Express"
          : isRef
            ? "Gerar Referência e Finalizar"
            : "Finalizar Encomenda"}
      </Button>

      <ErrorMessage
        error={errorMessage}
        data-testid="appypay-payment-error-message"
      />
    </div>
  )
}

export default AppyPayPaymentButton
