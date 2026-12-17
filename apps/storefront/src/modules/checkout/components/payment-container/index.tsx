import { Radio as RadioGroupOption } from "@headlessui/react"
import { Text, clx } from "@modules/common/components/ui"
import React, { useContext } from "react"

import Radio from "@modules/common/components/radio"

import { getPaymentInfo, isAppyPayGpo, isAppyPayRef, isManual } from "@lib/constants"
import { normalizeAngolaMsisdn } from "@lib/util/appypay"
import { getPaymentErrorMessage } from "@lib/util/payment-error"
import SkeletonCardDetails from "@modules/skeletons/components/skeleton-card-details"
import { PaymentElement } from "@stripe/react-stripe-js"
import PaymentTest from "../payment-test"
import { StripeContext } from "../payment-wrapper/stripe-wrapper"

type PaymentContainerProps = {
  paymentProviderId: string
  selectedPaymentOptionId: string | null
  disabled?: boolean
  children?: React.ReactNode
}

const PaymentContainer: React.FC<PaymentContainerProps> = ({
  paymentProviderId,
  selectedPaymentOptionId,
  disabled = false,
  children,
}) => {
  const isDevelopment = process.env.NODE_ENV === "development"
  const paymentInfo = getPaymentInfo(paymentProviderId)

  return (
    <RadioGroupOption
      key={paymentProviderId}
      value={paymentProviderId}
      disabled={disabled}
      className={clx(
        "flex flex-col gap-y-2 text-small-regular cursor-pointer py-4 border rounded-rounded px-8 mb-2 hover:shadow-borders-interactive-with-active focus:outline-none focus-visible:ring-2 focus-visible:ring-black/15",
        {
          "border-ui-border-interactive":
            selectedPaymentOptionId === paymentProviderId,
        }
      )}
    >
      <div className="flex items-center justify-between ">
        <div className="flex items-center gap-x-4">
          <Radio checked={selectedPaymentOptionId === paymentProviderId} />
          <Text className="text-base-regular">
            {paymentInfo?.title || paymentProviderId}
          </Text>
          {isManual(paymentProviderId) && isDevelopment && (
            <PaymentTest className="hidden small:block" />
          )}
        </div>
        <span className="justify-self-end text-ui-fg-base">
          {paymentInfo?.icon}
        </span>
      </div>
      {isManual(paymentProviderId) && isDevelopment && (
        <PaymentTest className="small:hidden text-[10px]" />
      )}
      {children}
    </RadioGroupOption>
  )
}

export default PaymentContainer

export const AppyPayPaymentContainer = ({
  paymentProviderId,
  selectedPaymentOptionId,
  disabled = false,
  phoneNumber,
  onPhoneChange,
}: Omit<PaymentContainerProps, "children"> & {
  phoneNumber: string
  onPhoneChange: (nextPhone: string) => void
}) => {
  const isSelected = selectedPaymentOptionId === paymentProviderId
  const isGpo = isAppyPayGpo(paymentProviderId)
  const isRef = isAppyPayRef(paymentProviderId)
  const phoneCheck = normalizeAngolaMsisdn(phoneNumber)
  const showValidationHint = phoneNumber.trim().length > 0 && !phoneCheck.valid

  return (
    <PaymentContainer
      paymentProviderId={paymentProviderId}
      selectedPaymentOptionId={selectedPaymentOptionId}
      disabled={disabled}
    >
      {isSelected && isGpo && (
        <div
          className="mt-3 rounded-xl bg-[#F6F6F4] p-4 transition-all duration-150"
          onClick={(e) => e.stopPropagation()}
        >
          <label
            htmlFor="appypay-gpo-phone"
            className="block text-xs font-medium text-[#1A1C20]"
          >
            Telemóvel associado ao Multicaixa Express
          </label>
          <div className="mt-2 flex items-center gap-2">
            <span className="inline-flex h-10 items-center rounded-xl bg-white px-3 text-xs font-medium tabular-nums text-[#4B5563]">
              +244
            </span>
            <input
              id="appypay-gpo-phone"
              type="tel"
              inputMode="numeric"
              value={phoneNumber}
              onChange={(e) => onPhoneChange(e.target.value)}
              placeholder="923 456 789"
              aria-label="Telemóvel Multicaixa Express"
              data-testid="appypay-gpo-phone-input"
              className="h-10 w-full rounded-xl bg-white px-3.5 text-sm tabular-nums text-[#1A1C20] outline-none ring-1 ring-black/10 transition focus:ring-2 focus:ring-[#1F2937]"
            />
          </div>
          {showValidationHint ? (
            <Text className="mt-2 text-xs text-[#BE123C]">
              {phoneCheck.error}
            </Text>
          ) : (
            <Text className="mt-2 text-xs text-[#5A606D]">
              Receberá uma notificação de confirmação na app Multicaixa Express
              válida por 90 segundos.
            </Text>
          )}
        </div>
      )}

      {isSelected && isRef && (
        <div className="mt-3 rounded-xl bg-[#F6F6F4] p-4 transition-all duration-150">
          <Text className="text-xs font-medium text-[#1A1C20]">
            Entidade 00191 · Referência gerada na revisão
          </Text>
          <Text className="mt-1 text-xs leading-relaxed text-[#5A606D]">
            Pode pagar em qualquer Multicaixa Express, ATM ou Internet Banking
            em Angola dentro de 48 horas.
          </Text>
        </div>
      )}
    </PaymentContainer>
  )
}

export const StripePaymentContainer = ({
  paymentProviderId,
  selectedPaymentOptionId,
  disabled = false,
  setError,
  setPaymentComplete,
}: Omit<PaymentContainerProps, "children"> & {
  setError: (error: string | null) => void
  setPaymentComplete: (complete: boolean) => void
}) => {
  const stripeReady = useContext(StripeContext)

  return (
    <PaymentContainer
      paymentProviderId={paymentProviderId}
      selectedPaymentOptionId={selectedPaymentOptionId}
      disabled={disabled}
    >
      {selectedPaymentOptionId === paymentProviderId &&
        (stripeReady ? (
          <div className="my-4 transition-all duration-150 ease-in-out">
            <Text className="txt-medium-plus text-ui-fg-base mb-1">
              Enter your payment details:
            </Text>
            <PaymentElement
              options={{ layout: "accordion" }}
              onChange={(e) => {
                setError(null)
                setPaymentComplete(e.complete)
              }}
              // Without a handler Stripe.js reports a failed mount as an
              // unhandled "payment Element loaderror" and the option renders
              // blank with no explanation. Surface it in the checkout's own
              // error slot instead.
              onLoadError={(e) => {
                setPaymentComplete(false)
                setError(
                  getPaymentErrorMessage(e.error) ??
                    "Could not load the payment methods."
                )
              }}
            />
          </div>
        ) : (
          <SkeletonCardDetails />
        ))}
    </PaymentContainer>
  )
}
