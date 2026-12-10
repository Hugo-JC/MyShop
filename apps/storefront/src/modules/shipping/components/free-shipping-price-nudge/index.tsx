"use client"

import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Text } from "@modules/common/components/ui"
import { XMark } from "@medusajs/icons"
import React, { useState } from "react"

type FreeShippingPriceNudgeProps = {
  variant?: "popup" | "inline"
  cart: HttpTypes.StoreCart
  shippingOptions: HttpTypes.StoreCartShippingOption[]
}

const FreeShippingPriceNudge: React.FC<FreeShippingPriceNudgeProps> = ({
  variant = "popup",
  cart,
  shippingOptions,
}) => {
  const [dismissed, setDismissed] = useState(false)

  if (dismissed || !cart?.items?.length) {
    return null
  }

  const freeShippingOption = shippingOptions.find((opt) =>
    opt.prices?.some((p) => p.amount === 0)
  )

  if (!freeShippingOption) {
    return null
  }

  const threshold = 100
  const currentSubtotal = cart.item_subtotal ?? 0
  const remaining = Math.max(0, threshold - currentSubtotal)

  if (variant === "inline") {
    return null
  }

  return (
    <div className="fixed bottom-4 right-4 z-40 max-w-xs rounded-rounded border border-ui-border-base bg-white p-4 shadow-elevation-modal">
      <div className="flex items-start justify-between gap-x-2">
        <Text className="txt-small-plus text-ui-fg-base">
          {remaining === 0
            ? "You unlocked free shipping!"
            : `Add ${convertToLocale({
                amount: remaining,
                currency_code: cart.currency_code,
              })} more for free shipping`}
        </Text>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Close"
          className="text-ui-fg-muted hover:text-ui-fg-base"
        >
          <XMark />
        </button>
      </div>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-ui-bg-subtle">
        <div
          className="h-full bg-ui-fg-interactive transition-all"
          style={{
            width: `${Math.min(100, (currentSubtotal / threshold) * 100)}%`,
          }}
        />
      </div>
      <div className="mt-2">
        <LocalizedClientLink
          href="/mystore"
          className="text-xs text-ui-fg-interactive hover:underline"
        >
          Continue shopping
        </LocalizedClientLink>
      </div>
    </div>
  )
}

export default FreeShippingPriceNudge
