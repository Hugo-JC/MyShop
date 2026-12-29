import { Metadata } from "next"
import { redirect } from "next/navigation"
import { Suspense, type ReactNode } from "react"

import { listCartOptions, retrieveCart } from "@lib/data/cart"
import { retrieveCustomer } from "@lib/data/customer"
import { resolveTenantTheme } from "@lib/data/themes"
import { StoreNotFoundError } from "@lib/store-errors"
import { TenantProvider } from "@lib/tenant-context"
import { getBaseURL } from "@lib/util/env"
import type { StoreCart } from "@medusajs/types"
import AnnouncementBar from "@modules/layout/components/announcement-bar"
import CartMismatchBanner from "@modules/layout/components/cart-mismatch-banner"
import ThemeWrapper from "@modules/layout/components/theme-wrapper"
import Footer from "@modules/layout/templates/footer"
import Nav from "@modules/layout/templates/nav"
import FreeShippingPriceNudge from "@modules/shipping/components/free-shipping-price-nudge"

export const metadata: Metadata = {
  metadataBase: new URL(getBaseURL()),
}

async function DeferredShippingNudge({ cart }: { cart: StoreCart }) {
  const { shipping_options } = await listCartOptions().catch(() => ({
    shipping_options: [],
  }))
  if (!shipping_options.length) {
    return null
  }
  return (
    <FreeShippingPriceNudge
      variant="popup"
      cart={cart}
      shippingOptions={shipping_options}
    />
  )
}

export default async function PageLayout(
  props: LayoutProps<"/[countryCode]">
) {
  const children = props.children as ReactNode

  let tenantTheme: Awaited<ReturnType<typeof resolveTenantTheme>>
  try {
    tenantTheme = await resolveTenantTheme()
  } catch (error) {
    if (error instanceof StoreNotFoundError) {
      redirect("/loja-nao-encontrada")
    }
    throw error
  }

  const [customer, cart] = await Promise.all([
    retrieveCustomer().catch(() => null),
    retrieveCart().catch(() => null),
  ])

  return (
    <TenantProvider tenantSlug={tenantTheme.store.slug}>
      <ThemeWrapper
        settings={tenantTheme.theme.settings}
        themeId={tenantTheme.theme.theme_id}
        themeVersion={tenantTheme.theme.theme_version}
        storeSlug={tenantTheme.store.slug}
      >
        <AnnouncementBar
          announcement={tenantTheme.theme.settings.announcement}
          elements={tenantTheme.theme.settings.elements}
          storeSlug={tenantTheme.store.slug}
          themeId={tenantTheme.theme.theme_id}
        />
        <Nav tenantTheme={tenantTheme} />
        {customer && cart && (
          <CartMismatchBanner customer={customer} cart={cart} />
        )}

        {cart && (
          <Suspense fallback={null}>
            <DeferredShippingNudge cart={cart} />
          </Suspense>
        )}
        <div className="flex-1">{children}</div>
        <Footer tenantTheme={tenantTheme} />
      </ThemeWrapper>
    </TenantProvider>
  )
}
