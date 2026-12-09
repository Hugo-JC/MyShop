import { Suspense } from "react"

import { listLocales } from "@lib/data/locales"
import { getLocale } from "@lib/data/locale-actions"
import { listRegions } from "@lib/data/regions"
import { ResolvedTenantTheme } from "@lib/theme-engine/contracts"
import { SKY_BLUE_DEFAULT_SETTINGS } from "@lib/theme-engine/themes/sky-blue"
import { StoreRegion } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import CartButton from "@modules/layout/components/cart-button"
import Search from "@modules/layout/components/search"
import SideMenu from "@modules/layout/components/side-menu"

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

  const settings = tenantTheme?.theme.settings ?? SKY_BLUE_DEFAULT_SETTINGS
  const storeName =
    settings.brand.store_name || tenantTheme?.store.name || "Aurora Cove"
  const navLinks = settings.header.nav_links.slice(0, 5)

  return (
    <div className="sticky top-0 inset-x-0 z-50 group">
      <header className="relative h-16 mx-auto border-b border-[var(--ms-border-subtle)]/70 bg-[var(--ms-bg-surface)]/95 backdrop-blur-md transition-colors duration-200">
        <nav className="content-container flex items-center justify-between gap-4 w-full h-full text-sm text-[var(--ms-fg-muted)]">
          {/* Zona 1: Menu mobile + Identidade da loja */}
          <div className="flex items-center gap-3 flex-1 basis-0 h-full min-w-0">
            <div className="h-full small:hidden flex items-center">
              <SideMenu
                regions={regions}
                locales={locales}
                currentLocale={currentLocale}
                storeName={storeName}
              />
            </div>

            <LocalizedClientLink
              href="/"
              className="flex items-center gap-2 text-[var(--ms-fg-primary)] hover:opacity-80 transition-opacity truncate"
              data-testid="nav-store-link"
            >
              {settings.brand.logo_url ? (
                <img
                  src={settings.brand.logo_url}
                  alt={storeName}
                  referrerPolicy="no-referrer"
                  className="h-7 w-auto object-contain"
                />
              ) : null}
              <span className="font-bold text-lg tracking-tight truncate">
                {storeName}
              </span>
            </LocalizedClientLink>
          </div>

          {/* Zona 2: Links de navegacao canonicos (3 a 5 links) */}
          <ul
            className="hidden small:flex items-center justify-center gap-x-7 h-full"
            data-testid="nav-center-links"
          >
            {navLinks.map((link) => (
              <li key={`${link.label}-${link.href}`} className="shrink-0">
                <LocalizedClientLink
                  href={link.href}
                  className="text-[13px] font-medium text-[var(--ms-fg-muted)] hover:text-[var(--ms-accent)] transition-colors duration-150 whitespace-nowrap"
                >
                  {link.label}
                </LocalizedClientLink>
              </li>
            ))}
          </ul>

          {/* Zona 3: Acoes essenciais (Busca + Conta + Carrinho em pilula) */}
          <div className="flex items-center gap-x-4 h-full flex-1 basis-0 justify-end">
            {settings.header.show_search && <Search />}
            <div className="hidden small:flex items-center h-full">
              <LocalizedClientLink
                className="text-[13px] font-medium text-[var(--ms-fg-primary)] hover:text-[var(--ms-accent)] transition-colors whitespace-nowrap"
                href="/account"
                data-testid="nav-account-link"
              >
                Conta
              </LocalizedClientLink>
            </div>
            <Suspense
              fallback={
                <LocalizedClientLink
                  className="inline-flex items-center rounded-full bg-[var(--ms-accent-soft)] px-3.5 py-1.5 text-xs font-semibold text-[var(--ms-fg-primary)] tabular-nums whitespace-nowrap"
                  href="/cart"
                  data-testid="nav-cart-link"
                >
                  Cart (0)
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
