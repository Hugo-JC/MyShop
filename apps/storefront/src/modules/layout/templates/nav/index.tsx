import { Suspense } from "react"

import { listLocales } from "@lib/data/locales"
import { getLocale } from "@lib/data/locale-actions"
import { listRegions } from "@lib/data/regions"
import { ResolvedTenantTheme } from "@lib/theme-engine/contracts"
import { elementTextStyle } from "@lib/theme-engine/elements"
import { OBSIDIAN_NOIR_DEFAULT_SETTINGS } from "@lib/theme-engine/themes/obsidian-noir"
import { buildNavLinkKey } from "@lib/util/nav-links"
import { StoreRegion } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import MyShopLogo from "@modules/common/components/myshop-logo"
import CartButton from "@modules/layout/components/cart-button"
import Search from "@modules/layout/components/search"
import SideMenu from "@modules/layout/components/side-menu"
import WishlistNavLink from "@modules/layout/components/wishlist-nav-link"
import { ShoppingBag, User } from "lucide-react"

export default async function Nav({
  tenantTheme,
}: {
  tenantTheme?: ResolvedTenantTheme
}) {
  const [regions, locales, currentLocale] = await Promise.all([
    listRegions().then((regions: StoreRegion[]) => regions),
    listLocales(),
    getLocale(),
  ])

  const settings = tenantTheme?.theme.settings ?? OBSIDIAN_NOIR_DEFAULT_SETTINGS
  const storeName =
    settings.brand.store_name || tenantTheme?.store.name || "MyShop"
  const navLinks = settings.header.nav_links.slice(0, 5)

  return (
    <div className="sticky top-0 inset-x-0 z-50 group">
      <header
        className="relative mx-auto border-b bg-[var(--ms-bg-canvas)] transition-colors duration-200"
        style={{
          height: "var(--ms-header-height, 68px)",
          borderColor: "var(--ms-header-border, var(--ms-border-subtle))",
        }}
      >
        <nav className="content-container flex items-center justify-between gap-2 sm:gap-4 w-full h-full text-sm text-[var(--ms-fg-muted)]">
          {/* Zona 1: Menu mobile icon + Logo MyShop */}
          <div className="flex items-center gap-1.5 sm:gap-3 flex-1 small:basis-0 h-full min-w-0">
            <div className="h-full flex items-center">
              <SideMenu
                regions={regions}
                locales={locales}
                currentLocale={currentLocale}
                storeName={storeName}
                logoUrl={settings.brand.logo_url}
              />
            </div>

            <LocalizedClientLink
              href="/"
              className="inline-flex items-center hover:opacity-85 transition-opacity min-w-0 overflow-hidden"
              data-testid="nav-store-link"
            >
              <MyShopLogo
                storeName={storeName}
                logoUrl={settings.brand.logo_url}
                nameStyle={elementTextStyle(settings.elements, "header.brand")}
              />
            </LocalizedClientLink>
          </div>

          {/* Zona 2: Links de navegacao canonicos (3 a 5 links) */}
          <ul
            className="hidden small:flex items-center justify-center gap-x-8 h-full"
            data-testid="nav-center-links"
          >
            {navLinks.map((link, idx) => (
              <li key={buildNavLinkKey(link, idx)} className="shrink-0">
                <LocalizedClientLink
                  href={link.href}
                  className="ms-nav-link relative py-1 font-medium text-[var(--ms-fg-muted)] hover:text-[var(--ms-fg-primary)] transition-colors duration-150 whitespace-nowrap after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-[var(--ms-fg-primary)] after:scale-x-0 hover:after:scale-x-100 after:origin-left after:transition-transform after:duration-200 after:ease-out"
                >
                  {link.label}
                </LocalizedClientLink>
              </li>
            ))}
          </ul>

          {/* Zona 3: Acoes essenciais com icones Lucide */}
          <div className="flex items-center gap-x-1 sm:gap-x-3.5 h-full flex-none small:flex-1 small:basis-0 justify-end">
            {settings.header.show_search && <Search />}
            <WishlistNavLink />
            <div className="hidden small:flex items-center h-full">
              <LocalizedClientLink
                className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--ms-fg-primary)] hover:opacity-75 transition-opacity whitespace-nowrap px-1.5 py-1 rounded-md"
                href="/account"
                data-testid="nav-account-link"
              >
                <User className="w-[18px] h-[18px]" strokeWidth={1.85} />
                <span>Conta</span>
              </LocalizedClientLink>
            </div>
            <Suspense
              fallback={
                <LocalizedClientLink
                  className="relative inline-flex items-center gap-3 h-10 px-2 sm:px-3 rounded-xl text-[var(--ms-fg-primary)] whitespace-nowrap shrink-0"
                  href="/cart"
                  aria-label="Carrinho (vazio)"
                  data-testid="nav-cart-link"
                >
                  <span className="relative inline-flex items-center justify-center">
                    <ShoppingBag
                      className="w-[18px] h-[18px]"
                      strokeWidth={1.85}
                    />
                    <span
                      data-testid="nav-cart-count"
                      className="absolute -top-1.5 -right-2 min-w-[17px] h-[17px] px-1 rounded-full bg-[var(--ms-bg-subtle)] text-[var(--ms-fg-muted)] border border-[var(--ms-border-subtle)] text-[10px] font-bold leading-[15px] text-center tabular-nums"
                    >
                      0
                    </span>
                  </span>
                  <span className="hidden sm:inline text-[13px] font-medium">
                    Carrinho
                  </span>
                </LocalizedClientLink>
              }
            >
              <CartButton />
            </Suspense>
          </div>
        </nav>
      </header>
    </div>
  )
}
