"use client"

import { Locale } from "@lib/data/locales"
import { useWishlistIds } from "@lib/data/wishlist-client"
import useToggleState from "@lib/hooks/use-toggle-state"
import { CART_EASE_OUT } from "@lib/util/cart-events"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import MyShopLogo from "@modules/common/components/myshop-logo"
import { Text, clx } from "@modules/common/components/ui"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { ChevronRight, Heart, Menu, X } from "lucide-react"
import { useCallback, useEffect, useState, useSyncExternalStore } from "react"
import { createPortal } from "react-dom"
import CountrySelect from "../country-select"
import LanguageSelect from "../language-select"

const emptySubscribe = () => () => {}

const SideMenuItems: {
  label: string
  href: string
  testId: string
  showFavCount?: boolean
}[] = [
  { label: "Início", href: "/", testId: "inicio-link" },
  { label: "Loja MyStore", href: "/mystore", testId: "loja mystore-link" },
  {
    label: "Favoritos",
    href: "/favoritos",
    testId: "favoritos-link",
    showFavCount: true,
  },
  {
    label: "Essenciais",
    href: "/collections/everyday-basics",
    testId: "essenciais-link",
  },
  {
    label: "Inverno",
    href: "/collections/winter-layers",
    testId: "inverno-link",
  },
  { label: "Conta", href: "/account", testId: "conta-link" },
  { label: "Carrinho", href: "/cart", testId: "carrinho-link" },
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
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  )
  const { favoriteIds } = useWishlistIds()
  const favCount = favoriteIds.length
  const prefersReducedMotion = useReducedMotion()
  const countryToggleState = useToggleState()
  const languageToggleState = useToggleState()

  const closeCountry = countryToggleState.close
  const closeLanguage = languageToggleState.close

  const open = () => setIsOpen(true)
  const close = useCallback(() => {
    closeCountry()
    closeLanguage()
    setIsOpen(false)
  }, [closeCountry, closeLanguage])

  useEffect(() => {
    if (!isOpen) return

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        close()
      }
    }

    window.addEventListener("keydown", onKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener("keydown", onKeyDown)
    }
  }, [isOpen, close])

  return (
    <div className="h-full flex items-center">
      <button
        type="button"
        data-no-progress
        onClick={() => (isOpen ? close() : open())}
        data-testid="nav-menu-button"
        aria-label={isOpen ? "Fechar menu" : "Abrir menu"}
        aria-expanded={isOpen}
        aria-controls="store-navigation-menu"
        className="h-10 w-10 -ml-1.5 inline-flex items-center justify-center rounded-md text-[var(--ms-fg-primary)] hover:bg-[var(--ms-bg-subtle)] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ms-fg-primary)]"
      >
        <Menu className="w-5 h-5" strokeWidth={1.85} />
      </button>

      {mounted &&
        createPortal(
          <AnimatePresence>
            {isOpen && (
              <div
                id="store-navigation-menu"
                role="dialog"
                aria-modal="true"
                aria-labelledby="side-menu-title"
                className="fixed inset-0 z-[250] flex"
              >
                <motion.div
                  aria-hidden="true"
                  initial={prefersReducedMotion ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  onClick={close}
                  className="fixed inset-0 bg-black/65"
                  data-testid="side-menu-backdrop"
                />

                <motion.aside
                  initial={prefersReducedMotion ? false : { x: "-100%" }}
                  animate={{ x: 0 }}
                  exit={prefersReducedMotion ? undefined : { x: "-100%" }}
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  data-testid="nav-menu-popup"
                  data-lenis-prevent
                  className="relative z-10 w-[min(86vw,360px)] h-full bg-[#09090B] text-white border-r border-zinc-800 shadow-2xl flex flex-col justify-between p-6"
                >
                  <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
                    <div id="side-menu-title">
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
                    </div>
                    <button
                      type="button"
                      data-no-progress
                      data-testid="close-menu-button"
                      onClick={close}
                      aria-label="Fechar menu"
                      className="h-10 w-10 inline-flex items-center justify-center rounded-md text-zinc-300 hover:text-white hover:bg-zinc-800/80 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                    >
                      <X className="w-5 h-5" strokeWidth={1.85} />
                    </button>
                  </div>

                  <nav
                    aria-label="Navegação principal"
                    data-lenis-prevent
                    className="my-5 flex-1 overflow-y-auto no-scrollbar"
                  >
                    <ul className="flex flex-col gap-1.5">
                      {SideMenuItems.map((item, idx) => (
                        <motion.li
                          key={item.href}
                          initial={
                            prefersReducedMotion ? false : { opacity: 0, x: -10 }
                          }
                          animate={{ opacity: 1, x: 0 }}
                          transition={{
                            duration: 0.2,
                            delay: prefersReducedMotion ? 0 : Math.min(idx * 0.028, 0.16),
                            ease: CART_EASE_OUT,
                          }}
                        >
                          <LocalizedClientLink
                            href={item.href}
                            className="flex items-center justify-between py-2.5 px-2.5 rounded-lg text-lg font-semibold tracking-tight text-zinc-100 hover:bg-zinc-900 hover:text-white transition-[background-color,color,transform] duration-150 active:scale-[0.99]"
                            onClick={close}
                            data-testid={item.testId}
                          >
                            <span className="inline-flex items-center gap-2.5">
                              {item.showFavCount && (
                                <Heart className="w-4 h-4 text-rose-500" />
                              )}
                              <span>{item.label}</span>
                              <AnimatePresence initial={false}>
                                {item.showFavCount && favCount > 0 && (
                                  <motion.span
                                    key={`side-fav-${favCount}`}
                                    initial={
                                      prefersReducedMotion
                                        ? false
                                        : { scale: 0.6, opacity: 0 }
                                    }
                                    animate={{ scale: 1, opacity: 1 }}
                                    exit={
                                      prefersReducedMotion
                                        ? undefined
                                        : { scale: 0.6, opacity: 0 }
                                    }
                                    transition={{
                                      type: "spring",
                                      stiffness: 500,
                                      damping: 24,
                                    }}
                                    className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-rose-600 text-white text-[11px] font-bold tabular-nums"
                                  >
                                    {favCount}
                                  </motion.span>
                                )}
                              </AnimatePresence>
                            </span>
                            <ChevronRight
                              className="w-4 h-4 text-zinc-500"
                              strokeWidth={1.75}
                            />
                          </LocalizedClientLink>
                        </motion.li>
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
                </motion.aside>
              </div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </div>
  )
}

export default SideMenu
