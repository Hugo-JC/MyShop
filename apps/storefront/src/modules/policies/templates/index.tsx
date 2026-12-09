import { convertToLocale } from "@lib/util/money"
import { formatDayRange, StorePolicies } from "@lib/util/store-policies"
import { Heading } from "@modules/common/components/ui"
import React from "react"

export function PolicyPage({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <div className="content-container py-12 max-w-3xl">
      <Heading level="h1" className="text-2xl-semi mb-6">
        {title}
      </Heading>
      <div className="flex flex-col gap-y-4 text-base-regular text-ui-fg-base">
        {children}
      </div>
    </div>
  )
}

export function PlaceholderNotice() {
  return (
    <div className="rounded-rounded border border-ui-border-base bg-ui-bg-subtle p-4 text-small-regular text-ui-fg-subtle">
      This is starter store policy text. Update it with your store&apos;s actual details before launching.
    </div>
  )
}

export function PoliciesUnavailable() {
  return (
    <p className="text-ui-fg-subtle">
      Policy details are not currently configured for this region.
    </p>
  )
}

export function ShippingSummary({
  policies,
  currencyCode,
}: {
  policies: StorePolicies
  currencyCode: string
}) {
  return (
    <div className="rounded-rounded border border-ui-border-base p-4 flex flex-col gap-y-2 text-small-regular">
      <div className="flex justify-between">
        <span className="text-ui-fg-subtle">Standard shipping rate</span>
        <span className="font-medium">
          {policies.shippingRate === 0
            ? "Free"
            : convertToLocale({
                amount: policies.shippingRate,
                currency_code: currencyCode,
              })}
        </span>
      </div>
      <div className="flex justify-between">
        <span className="text-ui-fg-subtle">Handling time</span>
        <span className="font-medium">
          {formatDayRange(policies.handlingDays)} business days
        </span>
      </div>
      <div className="flex justify-between">
        <span className="text-ui-fg-subtle">Transit time</span>
        <span className="font-medium">
          {formatDayRange(policies.transitDays)} business days
        </span>
      </div>
    </div>
  )
}
