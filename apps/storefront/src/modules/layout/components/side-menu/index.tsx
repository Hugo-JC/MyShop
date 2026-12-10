"use client"

import {
  Dialog,
  DialogPanel,
  DialogTitle,
  Transition,
  TransitionChild,
} from "@headlessui/react"
import { Locale } from "@lib/data/locales"
import useToggleState from "@lib/hooks/use-toggle-state"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import MyShopLogo from "@modules/common/components/myshop-logo"
import { Text, clx } from "@modules/common/components/ui"
import {
  FAVORITES_UPDATED_EVENT,
  readFavoriteIds,
} from "@modules/layout/components/wishlist-nav-link"
import { ChevronRight, Heart, Menu, X } from "lucide-react"
import { Fragment, useEffect, useState } from "react"
import CountrySelect from "../country-select"
import LanguageSelect from "../language-select"

const SideMenuItems: { label: string; href: string; showFavCount?: boolean }[] = [
  { label: "Inicio", href: "/" },
  { label: "Loja MyStore", href: "/mystore" },
  { label: "Favoritos", href: "/favoritos", showFavCount: true },
  { label: "Essenciais", href: "/collections/everyday-basics" },
  { label: "Inverno", href: "/collections/winter-layers" },
  { label: "Conta", href: "/account" },
  { label: "Carrinho", href: "/cart" },
  { label: "Estudio de Temas", href: "/theme-studio" },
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
  storeName = "MyStore",
  logoUrl,
}: SideMenuProps) => {
  const [isOpen, setIsOpen] = useState(false)
  const [favCount, setFavCount] = useState(0)
  const countryToggleState = useToggleState()
  const languageToggleState = useToggleState()

  useEffect(() => {
    const sync = () => setFavCount(readFavoriteIds().length)
    sync()
    window.addEventListener(FAVORITES_UPDATED_EVENT, sync)
    window.addEventListener("storage", sync)
    return () => {
      window.removeEventListener(FAVORITES_UPDATED_EVENT, sync)
      window.removeEventListener("storage", sync)
    }
  }, [])

  const open = () => setIsOpen(true)
  const close = () => {
    countryToggleState.close()
    languageToggleState.close()
    setIsOpen(false)
  }

  return (
    <div className="h-full flex items-center">
      <button
        type="button"
        data-no-progress
        onClick={open}
        data-testid="nav-menu-button"
        aria-label={isOpen ? "Fechar menu" : "Abrir menu"}
        aria-expanded={isOpen}
        aria-controls="store-navigation-menu"
        className="h-10 w-10 -ml-1.5 inline-flex items-center justify-center rounded-md text-[var(--ms-fg-primary)] hover:bg-[var(--ms-bg-subtle)] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ms-fg-primary)]"
      >
        <Menu className="w-5 h-5" strokeWidth={1.85} />
      </button>

      <Transition show={isOpen} as={Fragment}>
        <Dialog
          as="div"
          id="store-navigation-menu"
          className="relative z-[200]"
          onClose={close}
        >
          <TransitionChild
            as={Fragment}
            enter="ease-out duration-200"
            enterFrom="opacity-0"
            enterTo="opacity-100"
            leave="ease-in duration-150"
            leaveFrom="opacity-100"
            leaveTo="opacity-0"
          >
            <div
              className="fixed inset-0 bg-black/65 backdrop-blur-[2px]"
              data-testid="side-menu-backdrop"
            />
          </TransitionChild>

          <div className="fixed inset-0 overflow-hidden">
            <div className="pointer-events-none fixed inset-y-0 left-0 flex max-w-full pr-10">
              <TransitionChild
                as={Fragment}
                enter="transform transition ease-out duration-250"
                enterFrom="-translate-x-full"
                enterTo="translate-x-0"
                leave="transform transition ease-in duration-200"
                leaveFrom="translate-x-0"
                leaveTo="-translate-x-full"
              >
                <DialogPanel
                  data-testid="nav-menu-popup"
                  data-lenis-prevent
                  className="pointer-events-auto w-[min(86vw,360px)] h-full bg-[#09090B] text-white border-r border-zinc-800 shadow-2xl flex flex-col justify-between p-6"
                >
                  <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
                    <DialogTitle as="div">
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
                    </DialogTitle>
                    <button
                      type="button"
                      data-no-progress
                      data-testid="close-menu-button"
                      onClick={close}
                      aria-label="Fechar menu"
                      className="h-10 w-10 inline-flex items-center justify-center rounded-md text-zinc-300 hover:text-white hover:bg-zinc-800/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                    >
                      <X className="w-5 h-5" strokeWidth={1.85} />
                    </button>
                  </div>

                  <nav
                    aria-label="Navegacao principal"
                    data-lenis-prevent
                    className="my-5 flex-1 overflow-y-auto no-scrollbar"
                  >
                    <ul className="flex flex-col gap-1.5">
                      {SideMenuItems.map((item) => (
                        <li key={item.href}>
                          <LocalizedClientLink
                            href={item.href}
                            className="flex items-center justify-between py-2.5 px-2.5 rounded-lg text-lg font-semibold tracking-tight text-zinc-100 hover:bg-zinc-900 hover:text-white transition-colors"
                            onClick={close}
                            data-testid={`${item.label.toLowerCase()}-link`}
                          >
                            <span className="inline-flex items-center gap-2.5">
                              {item.showFavCount && (
                                <Heart className="w-4 h-4 text-rose-500" />
                              )}
                              <span>{item.label}</span>
                              {item.showFavCount && favCount > 0 && (
                                <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-rose-600 text-white text-[11px] font-bold tabular-nums">
                                  {favCount}
                                </span>
                              )}
                            </span>
                            <ChevronRight
                              className="w-4 h-4 text-zinc-500"
                              strokeWidth={1.75}
                            />
                          </LocalizedClientLink>
                        </li>
                      ))}
                    </ul>
                  </nav>

                  <div className="flex flex-col gap-y-4 border-t border-zinc-800 pt-4 text-zinc-300">
                    {!!locales?.length && (
                      <div
                        className="flex justify-between items-center gap-2"
                        onClick={languageToggleState.toggle}
                      >
                        <div className="flex-1 min-w-0">
                          <LanguageSelect
                            toggleState={languageToggleState}
                            locales={locales}
                            currentLocale={currentLocale}
                          />
                        </div>
                        <ChevronRight
                          className={clx(
                            "w-4 h-4 shrink-0 transition-transform duration-150",
                            languageToggleState.state ? "-rotate-90" : ""
                          )}
                        />
                      </div>
                    )}
                    <div
                      className="flex justify-between items-center gap-2"
                      onClick={countryToggleState.toggle}
                    >
                      <div className="flex-1 min-w-0">
                        {regions && (
                          <CountrySelect
                            toggleState={countryToggleState}
                            regions={regions}
                          />
                        )}
                      </div>
                      <ChevronRight
                        className={clx(
                          "w-4 h-4 shrink-0 transition-transform duration-150",
                          countryToggleState.state ? "-rotate-90" : ""
                        )}
                      />
                    </div>
                    <Text className="text-xs text-zinc-400">
                      &copy; {new Date().getFullYear()} {storeName}. Powered by MyStore.
                    </Text>
                  </div>
                </DialogPanel>
              </TransitionChild>
            </div>
          </div>
        </Dialog>
      </Transition>
    </div>
  )
}

export default SideMenu
