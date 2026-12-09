"use client"

import { Locale } from "@lib/data/locales"
import useToggleState from "@lib/hooks/use-toggle-state"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import MyShopLogo from "@modules/common/components/myshop-logo"
import { Text, clx } from "@modules/common/components/ui"
import { ChevronRight, Menu, X } from "lucide-react"
import { useEffect, useState } from "react"
import { createPortal } from "react-dom"
import CountrySelect from "../country-select"
import LanguageSelect from "../language-select"

const SideMenuItems: { label: string; href: string }[] = [
  { label: "Inicio", href: "/" },
  { label: "Loja", href: "/store" },
  { label: "Essenciais", href: "/collections/everyday-basics" },
  { label: "Inverno", href: "/collections/winter-layers" },
  { label: "Conta", href: "/account" },
  { label: "Carrinho", href: "/cart" },
  { label: "Estudio de Temas (Teste)", href: "/theme-studio" },
]

type SideMenuProps = {
  regions: HttpTypes.StoreRegion[] | null
  locales: Locale[] | null
  currentLocale: string | null
  storeName?: string
  logoUrl?: string | null
}

const SideMenu = ({
  regions,
  locales,
  currentLocale,
  storeName = "MyShop",
  logoUrl,
}: SideMenuProps) => {
  const [isOpen, setIsOpen] = useState(false)
  const [mounted, setMounted] = useState(false)
  const countryToggleState = useToggleState()
  const languageToggleState = useToggleState()

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!isOpen) return

    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false)
      }
    }
    window.addEventListener("keydown", onKeyDown)

    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener("keydown", onKeyDown)
    }
  }, [isOpen])

  const close = () => setIsOpen(false)

  const drawer =
    mounted &&
    createPortal(
      <div
        aria-hidden={!isOpen}
        inert={!isOpen}
        className={clx(
          "fixed inset-0 z-[100] transition-opacity duration-200 ease-out",
          isOpen
            ? "pointer-events-auto opacity-100"
            : "pointer-events-none opacity-0"
        )}
      >
        <div
          className="fixed inset-0 bg-black/65"
          onClick={close}
          data-testid="side-menu-backdrop"
        />

        <aside
          id="store-navigation-menu"
          role="dialog"
          aria-modal="true"
          aria-label="Menu de navegacao"
          data-testid="nav-menu-popup"
          className={clx(
            "fixed top-0 left-0 bottom-0 z-[101] w-[min(86vw,360px)] bg-[#09090B] text-white border-r border-zinc-800 shadow-2xl flex flex-col justify-between p-6 transition-transform duration-200 ease-out",
            isOpen ? "translate-x-0" : "-translate-x-full"
          )}
        >
          <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
            <LocalizedClientLink
              href="/"
              onClick={close}
              className="hover:opacity-85 transition-opacity"
            >
              <MyShopLogo
                storeName={storeName}
                logoUrl={logoUrl}
                inverted
                size="sm"
              />
            </LocalizedClientLink>
            <button
              type="button"
              data-testid="close-menu-button"
              onClick={close}
              aria-label="Fechar menu"
              className="h-9 w-9 inline-flex items-center justify-center rounded-md text-zinc-300 hover:text-white hover:bg-zinc-800/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <X className="w-5 h-5" strokeWidth={1.85} />
            </button>
          </div>

          <nav aria-label="Navegacao mobile" className="my-6 flex-1 overflow-y-auto">
            <ul className="flex flex-col gap-2">
              {SideMenuItems.map((item) => (
                <li key={item.href}>
                  <LocalizedClientLink
                    href={item.href}
                    className="flex items-center justify-between py-2.5 px-2 rounded-md text-xl font-semibold tracking-tight text-zinc-100 hover:bg-zinc-900 hover:text-white transition-colors"
                    onClick={close}
                    data-testid={`${item.label.toLowerCase()}-link`}
                  >
                    <span>{item.label}</span>
                    <ChevronRight
                      className="w-4 h-4 text-zinc-500"
                      strokeWidth={1.75}
                    />
                  </LocalizedClientLink>
                </li>
              ))}
            </ul>
          </nav>

          <div className="flex flex-col gap-y-4 border-t border-zinc-800 pt-5 text-zinc-300">
            {!!locales?.length && (
              <div
                className="flex justify-between items-center"
                onMouseEnter={languageToggleState.open}
                onMouseLeave={languageToggleState.close}
              >
                <LanguageSelect
                  toggleState={languageToggleState}
                  locales={locales}
                  currentLocale={currentLocale}
                />
                <ChevronRight
                  className={clx(
                    "w-4 h-4 transition-transform duration-150",
                    languageToggleState.state ? "-rotate-90" : ""
                  )}
                />
              </div>
            )}
            <div
              className="flex justify-between items-center"
              onMouseEnter={countryToggleState.open}
              onMouseLeave={countryToggleState.close}
            >
              {regions && (
                <CountrySelect
                  toggleState={countryToggleState}
                  regions={regions}
                />
              )}
              <ChevronRight
                className={clx(
                  "w-4 h-4 transition-transform duration-150",
                  countryToggleState.state ? "-rotate-90" : ""
                )}
              />
            </div>
            <Text className="text-xs text-zinc-400">
              &copy; {new Date().getFullYear()} {storeName}. Powered by Mindshop.
            </Text>
          </div>
        </aside>
      </div>,
      document.body
    )

  return (
    <div className="h-full flex items-center">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        data-testid="nav-menu-button"
        aria-label={isOpen ? "Fechar menu" : "Abrir menu"}
        aria-expanded={isOpen}
        aria-controls="store-navigation-menu"
        className="h-9 w-9 -ml-1.5 inline-flex items-center justify-center rounded-md text-[var(--ms-fg-primary)] hover:bg-[var(--ms-bg-subtle)] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ms-fg-primary)]"
      >
        <Menu className="w-5 h-5" strokeWidth={1.85} />
      </button>
      {drawer}
    </div>
  )
}

export default SideMenu
