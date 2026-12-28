import { retrieveCart } from "@lib/data/cart"
import { retrieveCustomer } from "@lib/data/customer"
import { listRegions } from "@lib/data/regions"
import PaymentWrapper from "@modules/checkout/components/payment-wrapper"
import CheckoutForm from "@modules/checkout/templates/checkout-form"
import CheckoutSummary from "@modules/checkout/templates/checkout-summary"
import { HttpTypes } from "@medusajs/types"
import { Metadata } from "next"
import { notFound } from "next/navigation"

export const metadata: Metadata = {
  title: "Checkout",
}

function hydrateCartRegionCountries(
  cart: HttpTypes.StoreCart,
  regions: HttpTypes.StoreRegion[]
): HttpTypes.StoreCart {
  if (cart.region?.countries && cart.region.countries.length > 0) {
    return cart
  }

  const matchingRegion = regions.find((r) => r.id === cart.region_id)
  const fallbackCountries =
    matchingRegion?.countries && matchingRegion.countries.length > 0
      ? matchingRegion.countries
      : regions.flatMap((r) => r.countries ?? [])

  if (fallbackCountries.length === 0) {
    return cart
  }

  const uniqueCountries = Array.from(
    new Map(
      fallbackCountries
        .filter((country) => Boolean(country?.iso_2))
        .map((country) => [country.iso_2!.toLowerCase(), country])
    ).values()
  )

  return {
    ...cart,
    region: {
      ...(cart.region ?? matchingRegion ?? regions[0]),
      countries: uniqueCountries,
    } as HttpTypes.StoreRegion,
  }
}

export default async function Checkout() {
  const [rawCart, customer, regions] = await Promise.all([
    retrieveCart(),
    retrieveCustomer(),
    listRegions().catch(() => [] as HttpTypes.StoreRegion[]),
  ])

  if (!rawCart) {
    return notFound()
  }

  const cart = hydrateCartRegionCountries(rawCart, regions)

  return (
    <div className="grid grid-cols-1 small:grid-cols-[1fr_416px] content-container gap-x-40 py-12">
      <PaymentWrapper cart={cart}>
        <CheckoutForm cart={cart} customer={customer} />
      </PaymentWrapper>
      <CheckoutSummary cart={cart} />
    </div>
  )
}
