import crypto from "crypto"
import { sdk } from "@lib/config"
import { submitAdyenPayment } from "@lib/data/adyen"
import { placeOrder } from "@lib/data/cart"
import {
  getAuthHeaders,
  getCurrentTenantSlug,
  setCartId,
} from "@lib/data/cookies"
import { resolveTenantTheme } from "@lib/data/themes"
import {
  getConfiguredTenantSlugs,
  normalizeTenantSlug,
} from "@lib/tenant"
import { HttpTypes } from "@medusajs/types"
import { unstable_rethrow } from "next/navigation"
import { NextRequest, NextResponse } from "next/server"

export async function GET(req: NextRequest) {
  const { origin, searchParams } = req.nextUrl

  const rawCartId = searchParams.get("cart_id")
  const cartId =
    rawCartId && /^[a-zA-Z0-9_-]{4,128}$/.test(rawCartId) ? rawCartId : null
  const requestedCountryCode = searchParams.get("country_code")
  const countryCode =
    requestedCountryCode && /^[a-z]{2}$/i.test(requestedCountryCode)
      ? requestedCountryCode.toLowerCase()
      : null
  const requestedTenant = searchParams.get("tenant")
  const tenantSlug =
    requestedTenant === null
      ? await getCurrentTenantSlug()
      : normalizeTenantSlug(requestedTenant)
  if (
    !tenantSlug ||
    !getConfiguredTenantSlugs().includes(tenantSlug)
  ) {
    return new NextResponse("Not Found", { status: 404 })
  }
  const tenantTheme = await resolveTenantTheme({ tenant: tenantSlug })
  if (tenantTheme.store.slug !== tenantSlug) {
    return new NextResponse("Not Found", { status: 404 })
  }
  const paymentIntent = searchParams.get("payment_intent")
  const paymentIntentClientSecret = searchParams.get(
    "payment_intent_client_secret"
  )
  const redirectStatus = searchParams.get("redirect_status")

  const prefix = `/${tenantSlug}${countryCode ? `/${countryCode}` : ""}`
  const rejected = () =>
    NextResponse.redirect(`${origin}${prefix}/cart?error=payment_failed`)

  // Adyen returns the shopper here after a redirect, for example to their bank's
  // authentication page, with the result to submit to the payment session.
  const redirectResult = searchParams.get("redirectResult")

  if (!cartId) {
    return rejected()
  }

  const cart = await sdk.client
    .fetch<HttpTypes.StoreCartResponse>(`/store/carts/${cartId}`, {
      method: "GET",
      query: {
        fields: "sales_channel_id,payment_collection.payment_sessions.data",
      },
      headers: { ...(await getAuthHeaders()) },
      cache: "no-store",
    })
    .then(({ cart }) => cart)
    .catch(() => null)

  if (
    !cart ||
    !tenantTheme.store.sales_channel_id ||
    cart.sales_channel_id !== tenantTheme.store.sales_channel_id
  ) {
    return rejected()
  }

  if (redirectResult) {
    await setCartId(cartId, tenantSlug)

    try {
      // Redirects to the order confirmation once the payment is authorized.
      await submitAdyenPayment(
        { details: { redirectResult } },
        cartId,
        tenantSlug
      )
    } catch (error) {
      unstable_rethrow(error)
    }

    return rejected()
  }

  if (!paymentIntent || !paymentIntentClientSecret) {
    return rejected()
  }

  const paymentSession = cart?.payment_collection?.payment_sessions?.find(
    (session) => session.data?.id === paymentIntent
  )

  const expectedSecret =
    typeof paymentSession?.data?.client_secret === "string"
      ? paymentSession.data.client_secret
      : ""
  const secretMatches = (() => {
    if (!expectedSecret) return false
    const a = Buffer.from(expectedSecret)
    const b = Buffer.from(paymentIntentClientSecret)
    return a.length === b.length && crypto.timingSafeEqual(a, b)
  })()

  if (!paymentSession || !secretMatches) {
    return rejected()
  }

  await setCartId(cartId, tenantSlug)

  // The customer backed out or the bank declined. Stripe puts the PaymentIntent
  // back into `requires_payment_method`, so the Payment Element can mount
  // against it again — return to the payment step and let them retry.
  if (redirectStatus === "failed") {
    const params = new URLSearchParams({ step: "payment", payment_status: "failed" })
    return NextResponse.redirect(`${origin}${prefix}/checkout?${params}`)
  }

  try {
    await placeOrder(cartId, tenantSlug)
  } catch (error) {
    unstable_rethrow(error)

    return NextResponse.redirect(`${origin}${prefix}/cart?error=order_failed`)
  }

  // Only reached when the cart did not convert into an order.
  return NextResponse.redirect(`${origin}${prefix}/cart?error=order_failed`)
}
