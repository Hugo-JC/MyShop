"use client"

import { CART_EASE_OUT } from "@lib/util/cart-events"
import { convertToLocale } from "@lib/util/money"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import React from "react"

type CartTotalsProps = {
  totals: {
    total?: number | null
    subtotal?: number | null
    tax_total?: number | null
    currency_code: string
    item_subtotal?: number | null
    shipping_subtotal?: number | null
    discount_subtotal?: number | null
  }
}

const AnimatedAmount = ({
  amount,
  currencyCode,
  className,
  testId,
}: {
  amount: number
  currencyCode: string
  className?: string
  testId: string
}) => {
  const prefersReducedMotion = useReducedMotion()

  return (
    <motion.span
      key={`${testId}-${amount}`}
      initial={
        prefersReducedMotion ? false : { opacity: 0.45, y: -3, scale: 0.98 }
      }
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.18, ease: CART_EASE_OUT }}
      className={className ? `tabular-nums ${className}` : "tabular-nums"}
      data-testid={testId}
      data-value={amount}
    >
      {convertToLocale({ amount, currency_code: currencyCode })}
    </motion.span>
  )
}

const CartTotals: React.FC<CartTotalsProps> = ({ totals }) => {
  const prefersReducedMotion = useReducedMotion()
  const {
    currency_code,
    total,
    tax_total,
    item_subtotal,
    shipping_subtotal,
    discount_subtotal,
  } = totals

  return (
    <div>
      <div className="flex flex-col gap-y-2 txt-medium text-ui-fg-subtle ">
        <div className="flex items-center justify-between">
          <span>Subtotal (excl. shipping and taxes)</span>
          <AnimatedAmount
            amount={item_subtotal ?? 0}
            currencyCode={currency_code}
            testId="cart-subtotal"
          />
        </div>
        <div className="flex items-center justify-between">
          <span>Shipping</span>
          <AnimatedAmount
            amount={shipping_subtotal ?? 0}
            currencyCode={currency_code}
            testId="cart-shipping"
          />
        </div>
        <AnimatePresence initial={false}>
          {!!discount_subtotal && (
            <motion.div
              key="discount-row"
              initial={prefersReducedMotion ? false : { opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: CART_EASE_OUT }}
              className="flex items-center justify-between"
            >
              <span>Discount</span>
              <motion.span
                key={`discount-${discount_subtotal}`}
                initial={
                  prefersReducedMotion
                    ? false
                    : { opacity: 0.45, y: -3, scale: 0.98 }
                }
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.18, ease: CART_EASE_OUT }}
                className="text-ui-fg-interactive tabular-nums"
                data-testid="cart-discount"
                data-value={discount_subtotal || 0}
              >
                -{" "}
                {convertToLocale({
                  amount: discount_subtotal ?? 0,
                  currency_code,
                })}
              </motion.span>
            </motion.div>
          )}
        </AnimatePresence>
        <div className="flex justify-between">
          <span className="flex gap-x-1 items-center ">Taxes</span>
          <AnimatedAmount
            amount={tax_total ?? 0}
            currencyCode={currency_code}
            testId="cart-taxes"
          />
        </div>
      </div>
      <div className="h-px w-full border-b border-gray-200 my-4" />
      <div className="flex items-center justify-between text-ui-fg-base mb-2 txt-medium ">
        <span>Total</span>
        <AnimatedAmount
          amount={total ?? 0}
          currencyCode={currency_code}
          className="txt-xlarge-plus"
          testId="cart-total"
        />
      </div>
      <div className="h-px w-full border-b border-gray-200 mt-4" />
    </div>
  )
}

export default CartTotals
