import { CHECKOUT_MODE, DEFAULT_WHATSAPP_ORDER_PHONE } from "@lib/checkout-config"
import { listCartShippingMethods } from "@lib/data/fulfillment"
import { listCartPaymentMethods } from "@lib/data/payment"
import { HttpTypes } from "@medusajs/types"
import Addresses from "@modules/checkout/components/addresses"
import Payment from "@modules/checkout/components/payment"
import Review from "@modules/checkout/components/review"
import Shipping from "@modules/checkout/components/shipping"
import WhatsAppCheckout from "@modules/checkout/components/whatsapp-checkout"

export default async function CheckoutForm({
  cart,
  customer,
  storeName = "MyShop",
  merchantWhatsAppPhone,
  checkoutMode,
  countryCode,
}: {
  cart: HttpTypes.StoreCart | null
  customer: HttpTypes.StoreCustomer | null
  storeName?: string
  merchantWhatsAppPhone?: string | null
  checkoutMode?: "whatsapp" | "full"
  countryCode?: string
}) {
  if (!cart) {
    return null
  }

  const effectiveMode = checkoutMode ?? CHECKOUT_MODE
  if (effectiveMode !== "full") {
    return (
      <WhatsAppCheckout
        cart={cart}
        customer={customer}
        storeName={storeName}
        merchantWhatsAppPhone={
          merchantWhatsAppPhone || DEFAULT_WHATSAPP_ORDER_PHONE || null
        }
        countryCode={countryCode}
      />
    )
  }

  const shippingMethods = await listCartShippingMethods(cart.id)
  const paymentMethods = await listCartPaymentMethods(cart.region?.id ?? "")

  if (!shippingMethods || !paymentMethods) {
    return null
  }

  return (
    <div className="w-full grid grid-cols-1 gap-y-8">
      <Addresses cart={cart} customer={customer} />

      <Shipping cart={cart} availableShippingMethods={shippingMethods} />

      <Payment cart={cart} availablePaymentMethods={paymentMethods} />

      <Review cart={cart} />
    </div>
  )
}
