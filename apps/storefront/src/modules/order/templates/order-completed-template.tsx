import { Heading } from "@modules/common/components/ui"
import { cookies as nextCookies } from "next/headers"

import {
  getPaymentInfo,
  isAppyPayGpo,
  isAppyPayRef,
} from "@lib/constants"
import CartTotals from "@modules/common/components/cart-totals"
import Help from "@modules/order/components/help"
import Items from "@modules/order/components/items"
import OnboardingCta from "@modules/order/components/onboarding-cta"
import OrderDetails from "@modules/order/components/order-details"
import { HttpTypes } from "@medusajs/types"
import { convertToLocale } from "@lib/util/money"
import Divider from "@modules/common/components/divider"

type OrderCompletedTemplateProps = {
  order: HttpTypes.StoreOrder
}

export default async function OrderCompletedTemplate({
  order,
}: OrderCompletedTemplateProps) {
  const cookies = await nextCookies()
  const isOnboarding = cookies.get("_mystore_onboarding")?.value === "true"
  const payment = order.payment_collections?.[0]?.payments?.[0]
  const reference = payment?.data?.reference as
    | { entity?: string; referenceNumber?: string }
    | undefined
  const phoneMasked =
    typeof payment?.data?.phone_masked === "string"
      ? payment.data.phone_masked
      : undefined
  const paymentTitle = payment?.provider_id
    ? getPaymentInfo(payment.provider_id)?.title || payment.provider_id
    : "Manual Payment"

  return (
    <div className="py-6 min-h-[calc(100vh-64px)]">
      <div className="content-container flex flex-col justify-center items-center gap-y-10 max-w-4xl h-full w-full">
        {isOnboarding && <OnboardingCta orderId={order.id} />}
        <div
          className="flex flex-col gap-4 max-w-4xl h-full bg-white w-full py-10"
          data-testid="order-complete-container"
        >
          <Heading
            level="h1"
            className="flex flex-col gap-y-3 text-ui-fg-base text-3xl mb-4"
          >
            <span>Thank you!</span>
            <span>Your order was placed successfully.</span>
          </Heading>
          <OrderDetails order={order} />
          <Heading level="h2" className="flex flex-row text-3xl-regular mt-6">
            Summary
          </Heading>
          <Items order={order} />
          <CartTotals totals={order} />
          <div className="grid grid-cols-1 small:grid-cols-3 gap-4 py-6">
            <div>
              <Heading level="h3" className="text-base-semi mb-2">
                Shipping Address
              </Heading>
              <div className="text-small-regular text-ui-fg-subtle">
                <p>
                  {order.shipping_address?.first_name}{" "}
                  {order.shipping_address?.last_name}
                </p>
                <p>{order.shipping_address?.address_1}</p>
                <p>
                  {order.shipping_address?.postal_code}{" "}
                  {order.shipping_address?.city}
                </p>
                <p>{order.shipping_address?.country_code?.toUpperCase()}</p>
              </div>
            </div>
            <div>
              <Heading level="h3" className="text-base-semi mb-2">
                Contact
              </Heading>
              <div className="text-small-regular text-ui-fg-subtle">
                <p>{order.shipping_address?.phone}</p>
                <p>{order.email}</p>
              </div>
            </div>
            <div>
              <Heading level="h3" className="text-base-semi mb-2">
                Payment
              </Heading>
              <div className="text-small-regular text-ui-fg-subtle">
                <p data-testid="payment-method">{paymentTitle}</p>
                <p data-testid="payment-amount" className="tabular-nums">
                  {payment?.provider_id &&
                  isAppyPayRef(payment.provider_id) &&
                  reference?.referenceNumber
                    ? `Entidade ${reference.entity || "00191"} · Ref ${reference.referenceNumber} · ${convertToLocale(
                        {
                          amount: order.total,
                          currency_code: order.currency_code,
                        }
                      )}`
                    : payment?.provider_id &&
                        isAppyPayGpo(payment.provider_id) &&
                        phoneMasked
                      ? `Multicaixa Express (${phoneMasked}) · ${convertToLocale(
                          {
                            amount: order.total,
                            currency_code: order.currency_code,
                          }
                        )}`
                      : convertToLocale({
                          amount: order.total,
                          currency_code: order.currency_code,
                        })}
                </p>
              </div>
            </div>
          </div>
          <Divider />
          <Help />
        </div>
      </div>
    </div>
  )
}
