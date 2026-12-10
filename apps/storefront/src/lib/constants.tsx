import { CreditCard } from "@medusajs/icons"
import Bancontact from "@modules/common/icons/bancontact"
import Ideal from "@modules/common/icons/ideal"
import PayPal from "@modules/common/icons/paypal"
import React from "react"

/* Map of payment provider_id to their title and icon. Add in any payment providers you want to use. */
export const paymentInfoMap: Record<
  string,
  { title: string; icon: React.JSX.Element }
> = {
  pp_stripe_stripe: {
    title: "Credit card",
    icon: <CreditCard />,
  },
  "pp_stripe-ideal_stripe": {
    title: "iDeal",
    icon: <Ideal />,
  },
  "pp_stripe-bancontact_stripe": {
    title: "Bancontact",
    icon: <Bancontact />,
  },
  pp_paypal_paypal: {
    title: "PayPal",
    icon: <PayPal />,
  },
  pp_system_default: {
    title: "Manual Payment",
    icon: <CreditCard />,
  },
  // Add more payment providers here
}

/*
 * MyStore Payments registers one provider per payment account, with the ID
 * `pp_medusa-payments_{account}` or `pp_mystore-payments_{account}`.
 */
const MYSTORE_PAYMENTS_PREFIXES = [
  "pp_mystore-payments_",
  "pp_medusa-payments_",
]

const mystorePaymentsInfo = {
  title: "Credit card",
  icon: <CreditCard />,
}

/*
 * Adyen registers its provider with the ID `pp_adyen_{id}`.
 * Its Drop-in offers cards, Apple Pay, and Google Pay.
 */
const ADYEN_PREFIX = "pp_adyen_"

const adyenInfo = {
  title: "Card, Apple Pay, or Google Pay",
  icon: <CreditCard />,
}

export const getPaymentInfo = (providerId?: string) => {
  if (!providerId) {
    return undefined
  }

  if (isMyStorePayments(providerId)) {
    return mystorePaymentsInfo
  }

  if (isAdyen(providerId)) {
    return adyenInfo
  }

  return paymentInfoMap[providerId]
}

export const isAdyen = (providerId?: string) => {
  return !!providerId?.startsWith(ADYEN_PREFIX)
}

export const isMyStorePayments = (providerId?: string) => {
  return MYSTORE_PAYMENTS_PREFIXES.some((prefix) =>
    providerId?.startsWith(prefix)
  )
}

export const getMyStorePaymentsAccount = (paymentSession?: {
  provider_id: string
  data?: Record<string, unknown>
}) => {
  const account = paymentSession?.data?.stripe_account
  return isMyStorePayments(paymentSession?.provider_id) &&
    typeof account === "string"
    ? account
    : undefined
}

export const isStripeLike = (providerId?: string) => {
  return providerId?.startsWith("pp_stripe_") || isMyStorePayments(providerId)
}

export const isPaypal = (providerId?: string) => {
  return providerId?.startsWith("pp_paypal")
}
export const isManual = (providerId?: string) => {
  return providerId?.startsWith("pp_system_default")
}

// Add currencies that don't need to be divided by 100
export const noDivisionCurrencies = [
  "krw",
  "jpy",
  "vnd",
  "clp",
  "pyg",
  "xaf",
  "xof",
  "bif",
  "djf",
  "gnf",
  "kmf",
  "mga",
  "rwf",
  "xpf",
  "htg",
  "vuv",
  "xag",
  "xdr",
  "xau",
]
