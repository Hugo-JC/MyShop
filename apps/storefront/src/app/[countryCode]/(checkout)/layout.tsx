import LocalizedClientLink from "@modules/common/components/localized-client-link"
import ChevronDown from "@modules/common/icons/chevron-down"
import { Metadata } from "next"
import type { ReactNode } from "react"
import { resolveTenantTheme } from "@lib/data/themes"
import { TenantProvider } from "@lib/tenant-context"

export const metadata: Metadata = {
  robots: { index: false, follow: false },
}

export default async function CheckoutLayout({
  children,
}: LayoutProps<"/[countryCode]">) {
  const tenantTheme = await resolveTenantTheme()
  const layoutChildren = children as ReactNode

  return (
    <TenantProvider tenantSlug={tenantTheme.store.slug}>
      <div className="w-full bg-white relative small:min-h-screen">
        <div className="h-16 bg-white border-b ">
          <nav className="flex h-full items-center content-container justify-between">
            <LocalizedClientLink
              href="/cart"
              className="text-small-semi text-ui-fg-base flex items-center gap-x-2 uppercase flex-1 basis-0"
              data-testid="back-to-cart-link"
            >
              <ChevronDown className="rotate-90" size={16} />
              <span className="mt-px hidden small:block txt-compact-plus text-ui-fg-subtle hover:text-ui-fg-base ">
                Back to shopping cart
              </span>
              <span className="mt-px block small:hidden txt-compact-plus text-ui-fg-subtle hover:text-ui-fg-base">
                Back
              </span>
            </LocalizedClientLink>
            <LocalizedClientLink
              href="/"
              className="txt-compact-xlarge-plus text-ui-fg-subtle hover:text-ui-fg-base uppercase"
              data-testid="store-link"
            >
              MyStore
            </LocalizedClientLink>
            <div className="flex-1 basis-0" />
          </nav>
        </div>
        <div className="relative" data-testid="checkout-container">
          {layoutChildren}
        </div>
        <div className="py-4 w-full flex items-center justify-center">
          <span className="text-sm text-ui-fg-subtle">MyStore</span>
        </div>
      </div>
    </TenantProvider>
  )
}
