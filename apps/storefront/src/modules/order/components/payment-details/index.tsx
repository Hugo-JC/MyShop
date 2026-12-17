import { Container, Heading, Text } from "@modules/common/components/ui"

import {
  getPaymentInfo,
  isAppyPayGpo,
  isAppyPayRef,
  isStripeLike,
} from "@lib/constants"
import Divider from "@modules/common/components/divider"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"

type PaymentDetailsProps = {
  order: HttpTypes.StoreOrder
}

const PaymentDetails = ({ order }: PaymentDetailsProps) => {
  const payment = order.payment_collections?.[0]?.payments?.[0]
  const reference = payment?.data?.reference as
    | { entity?: string; referenceNumber?: string }
    | undefined
  const phoneMasked =
    typeof payment?.data?.phone_masked === "string"
      ? payment.data.phone_masked
      : undefined

  return (
    <div>
      <Heading level="h2" className="flex flex-row text-3xl-regular my-6">
        Payment
      </Heading>
      <div>
        {payment && (
          <div className="flex items-start gap-x-1 w-full">
            <div className="flex flex-col w-1/3">
              <Text className="txt-medium-plus text-ui-fg-base mb-1">
                Payment method
              </Text>
              <Text
                className="txt-medium text-ui-fg-subtle"
                data-testid="payment-method"
              >
                {getPaymentInfo(payment.provider_id)?.title ||
                  payment.provider_id}
              </Text>
            </div>
            <div className="flex flex-col w-2/3">
              <Text className="txt-medium-plus text-ui-fg-base mb-1">
                Payment details
              </Text>
              <div className="flex gap-2 txt-medium text-ui-fg-subtle items-center">
                <Container className="flex items-center h-7 w-fit p-2 bg-ui-button-neutral-hover">
                  {getPaymentInfo(payment.provider_id)?.icon}
                </Container>
                <Text data-testid="payment-amount" className="tabular-nums">
                  {isStripeLike(payment.provider_id) && payment.data?.card_last4
                    ? `**** **** **** ${payment.data.card_last4}`
                    : isAppyPayRef(payment.provider_id) &&
                        reference?.referenceNumber
                      ? `Entidade ${reference.entity || "00191"} · Ref ${reference.referenceNumber} (${convertToLocale(
                          {
                            amount: payment.amount,
                            currency_code: order.currency_code,
                          }
                        )})`
                      : isAppyPayGpo(payment.provider_id) && phoneMasked
                        ? `Multicaixa Express (${phoneMasked}) · ${convertToLocale(
                            {
                              amount: payment.amount,
                              currency_code: order.currency_code,
                            }
                          )}`
                        : `${convertToLocale({
                            amount: payment.amount,
                            currency_code: order.currency_code,
                          })} paid at ${
                            payment.created_at
                              ? new Date(payment.created_at).toISOString().slice(0, 10)
                              : ""
                          }`}
                </Text>
              </div>
            </div>
          </div>
        )}
      </div>

      <Divider className="mt-8" />
    </div>
  )
}

export default PaymentDetails
