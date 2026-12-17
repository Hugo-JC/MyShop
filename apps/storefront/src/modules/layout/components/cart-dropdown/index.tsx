"use client"

import { retrieveCart } from "@lib/data/cart"
import { CART_UPDATED_EVENT, CartUpdatedDetail } from "@lib/util/cart-events"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"
import DeleteButton from "@modules/common/components/delete-button"
import LineItemOptions from "@modules/common/components/line-item-options"
import LineItemPrice from "@modules/common/components/line-item-price"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Thumbnail from "@modules/products/components/thumbnail"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { ShoppingBag } from "lucide-react"
import { usePathname } from "next/navigation"
import { useEffect, useRef, useState } from "react"

const countItems = (cart?: HttpTypes.StoreCart | null) =>
  cart?.items?.reduce((acc, item) => acc + item.quantity, 0) || 0

const CartDropdown = ({
  cart: serverCart,
}: {
  cart?: HttpTypes.StoreCart | null
}) => {
  const prefersReducedMotion = useReducedMotion()
  const [clientCart, setClientCart] = useState<HttpTypes.StoreCart | null>(null)
  const [overrideCart, setOverrideCart] = useState<
    HttpTypes.StoreCart | null | undefined
  >(undefined)
  const [optimisticDelta, setOptimisticDelta] = useState(0)
  const [cartDropdownOpen, setCartDropdownOpen] = useState(false)
  const [pulseKey, setPulseKey] = useState(0)

  const timerRef = useRef<number | null>(null)
  const pathname = usePathname()

  // Clear optimistic override when fresh serverCart arrives from router.refresh()
  useEffect(() => {
    setOverrideCart(undefined)
    setOptimisticDelta(0)
  }, [serverCart])

  const open = () => setCartDropdownOpen(true)
  const close = () => setCartDropdownOpen(false)

  const timedOpen = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
    }
    open()
    timerRef.current = window.setTimeout(() => {
      close()
      timerRef.current = null
    }, 4500)
  }

  const openAndCancel = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
    open()
  }

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current)
      }
    }
  }, [])

  useEffect(() => {
    if (serverCart) {
      return
    }
    let mounted = true
    retrieveCart()
      .then((cart) => {
        if (mounted) {
          setClientCart(cart)
        }
      })
      .catch(() => {})
    return () => {
      mounted = false
    }
  }, [serverCart])

  useEffect(() => {
    let mounted = true

    const handleCartUpdated = (event: Event) => {
      const detail = (event as CustomEvent<CartUpdatedDetail | undefined>)
        .detail

      if (detail?.cart) {
        setOverrideCart(detail.cart)
        setOptimisticDelta(0)
        return
      }

      if (typeof detail?.delta === "number" && detail.delta !== 0) {
        setOptimisticDelta((prev) => Math.max(0, prev + detail.delta!))
      }

      retrieveCart()
        .then((cart) => {
          if (mounted && cart) {
            setOverrideCart(cart)
            setOptimisticDelta(0)
          }
        })
        .catch(() => {})
    }

    window.addEventListener(CART_UPDATED_EVENT, handleCartUpdated)
    return () => {
      mounted = false
      window.removeEventListener(CART_UPDATED_EVENT, handleCartUpdated)
    }
  }, [])

  const cartState =
    overrideCart !== undefined ? overrideCart : serverCart ?? clientCart
  const totalItems = Math.max(0, countItems(cartState) + optimisticDelta)
  const subtotal = cartState?.subtotal ?? 0

  const prevTotalRef = useRef<number | null>(null)

  useEffect(() => {
    if (prevTotalRef.current === null) {
      prevTotalRef.current = totalItems
      return
    }

    const prev = prevTotalRef.current
    prevTotalRef.current = totalItems

    if (totalItems > prev) {
      setPulseKey((k) => k + 1)
      if (!pathname.includes("/cart")) {
        timedOpen()
      }
    }
  }, [totalItems, pathname])

  return (
    <div
      className="h-full z-50"
      onMouseEnter={openAndCancel}
      onMouseLeave={close}
    >
      <div className="relative h-full flex items-center">
        <LocalizedClientLink
          className="relative inline-flex items-center gap-3 h-10 px-2.5 sm:px-3 rounded-xl text-[var(--ms-fg-primary)] hover:bg-[var(--ms-bg-subtle)] transition-colors duration-150 whitespace-nowrap shrink-0"
          href="/cart"
          aria-label={
            totalItems > 0
              ? `Carrinho (${totalItems} ${
                  totalItems === 1 ? "item" : "itens"
                })`
              : "Carrinho (vazio)"
          }
          data-testid="nav-cart-link"
        >
          <motion.span
            key={`bag-${pulseKey}`}
            initial={false}
            animate={
              !prefersReducedMotion && pulseKey > 0
                ? { scale: [1, 1.22, 0.94, 1], rotate: [0, -8, 6, 0] }
                : { scale: 1, rotate: 0 }
            }
            transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
            className="relative inline-flex items-center justify-center"
          >
            <ShoppingBag className="w-[18px] h-[18px]" strokeWidth={1.85} />
            <AnimatePresence>
              {!prefersReducedMotion && pulseKey > 0 && (
                <motion.span
                  key={`halo-${pulseKey}`}
                  aria-hidden="true"
                  initial={{ scale: 0.7, opacity: 0.75 }}
                  animate={{ scale: 2.1, opacity: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.5, ease: "easeOut" }}
                  className="pointer-events-none absolute -top-1.5 -right-2 h-[17px] w-[17px] rounded-full border-2 border-[var(--ms-accent)]"
                />
              )}
            </AnimatePresence>
            <motion.span
              key={`badge-${totalItems}`}
              initial={false}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              transition={{ type: "spring", stiffness: 520, damping: 22 }}
              data-testid="nav-cart-count"
              className={`absolute -top-1.5 -right-2 min-w-[17px] h-[17px] px-1 rounded-full text-[10px] font-bold leading-[15px] text-center tabular-nums transition-colors duration-200 ${
                totalItems > 0
                  ? "bg-[var(--ms-accent)] text-[var(--ms-accent-fg)] shadow-sm"
                  : "bg-[var(--ms-bg-subtle)] text-[var(--ms-fg-muted)] border border-[var(--ms-border-subtle)]"
              }`}
            >
              {totalItems > 99 ? "99+" : totalItems}
            </motion.span>
          </motion.span>
          <span className="hidden sm:inline text-[13px] font-medium">
            Carrinho
          </span>
          <span className="sr-only" aria-live="polite">
            {totalItems} {totalItems === 1 ? "item" : "itens"} no carrinho
          </span>
        </LocalizedClientLink>

        <AnimatePresence>
          {cartDropdownOpen && (
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: 6 }}
              transition={{ duration: 0.16, ease: "easeOut" }}
              className="hidden small:block absolute top-[calc(100%+1px)] right-0 bg-[var(--ms-bg-surface)] border border-[var(--ms-border-subtle)] rounded-b-[var(--ms-radius)] shadow-lg w-[420px] text-[var(--ms-fg-primary)]"
              data-testid="nav-cart-dropdown"
            >
              <div className="p-4 flex items-center justify-between border-b border-[var(--ms-border-subtle)]">
                <h3 className="text-base font-semibold">Carrinho</h3>
                <span className="text-xs text-[var(--ms-fg-muted)] tabular-nums">
                  {totalItems} {totalItems === 1 ? "item" : "itens"}
                </span>
              </div>
              {cartState && cartState.items?.length ? (
                <>
                  <div className="overflow-y-scroll max-h-[402px] px-4 py-4 grid grid-cols-1 gap-y-6 no-scrollbar">
                    {[...cartState.items]
                      .sort((a, b) => {
                        return (a.created_at ?? "") > (b.created_at ?? "")
                          ? -1
                          : 1
                      })
                      .map((item) => (
                        <div
                          className="grid grid-cols-[96px_1fr] gap-x-4"
                          key={item.id}
                          data-testid="cart-item"
                        >
                          <LocalizedClientLink
                            href={`/products/${item.product_handle}`}
                            className="w-24"
                          >
                            <Thumbnail
                              thumbnail={item.thumbnail}
                              images={item.variant?.product?.images}
                              size="square"
                            />
                          </LocalizedClientLink>
                          <div className="flex flex-col justify-between flex-1 min-w-0">
                            <div className="flex flex-col flex-1">
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex flex-col min-w-0">
                                  <h3 className="text-sm font-medium truncate">
                                    <LocalizedClientLink
                                      href={`/products/${item.product_handle}`}
                                      data-testid="product-link"
                                    >
                                      {item.title}
                                    </LocalizedClientLink>
                                  </h3>
                                  <LineItemOptions
                                    variant={item.variant}
                                    data-testid="cart-item-variant"
                                    data-value={item.variant}
                                  />
                                  <span
                                    className="text-xs text-[var(--ms-fg-muted)] tabular-nums"
                                    data-testid="cart-item-quantity"
                                    data-value={item.quantity}
                                  >
                                    Quantidade: {item.quantity}
                                  </span>
                                </div>
                                <div className="flex justify-end shrink-0">
                                  <LineItemPrice
                                    item={item}
                                    style="tight"
                                    currencyCode={cartState.currency_code}
                                  />
                                </div>
                              </div>
                            </div>
                            <DeleteButton
                              id={item.id}
                              className="mt-1"
                              data-testid="cart-item-remove-button"
                            >
                              Remover
                            </DeleteButton>
                          </div>
                        </div>
                      ))}
                  </div>
                  <div className="p-4 border-t border-[var(--ms-border-subtle)] flex flex-col gap-y-4 text-small-regular">
                    <div className="flex items-center justify-between">
                      <span className="text-[var(--ms-fg-primary)] font-semibold">
                        Subtotal{" "}
                        <span className="font-normal text-[var(--ms-fg-muted)]">
                          (sem taxas)
                        </span>
                      </span>
                      <span
                        className="text-base font-semibold tabular-nums"
                        data-testid="cart-subtotal"
                        data-value={subtotal}
                      >
                        {convertToLocale({
                          amount: subtotal,
                          currency_code: cartState.currency_code,
                        })}
                      </span>
                    </div>
                    <LocalizedClientLink
                      href="/cart"
                      onClick={close}
                      className="flex w-full items-center justify-center rounded-[var(--ms-radius)] bg-[var(--ms-accent)] px-4 py-3 text-sm font-semibold text-[var(--ms-accent-fg)] hover:bg-[var(--ms-accent-hover)] transition-colors"
                      data-testid="go-to-cart-button"
                    >
                      Ir para o carrinho
                    </LocalizedClientLink>
                  </div>
                </>
              ) : (
                <div>
                  <div className="flex py-14 flex-col gap-y-4 items-center justify-center">
                    <div className="bg-[var(--ms-bg-subtle)] text-xs font-semibold flex items-center justify-center w-8 h-8 rounded-full text-[var(--ms-fg-muted)] tabular-nums">
                      <span>0</span>
                    </div>
                    <span className="text-sm text-[var(--ms-fg-muted)]">
                      O seu carrinho esta vazio.
                    </span>
                    <div>
                      <LocalizedClientLink
                        href="/mystore"
                        onClick={close}
                        className="inline-flex items-center justify-center rounded-[var(--ms-radius)] bg-[var(--ms-accent)] px-4 py-2 text-sm font-semibold text-[var(--ms-accent-fg)] hover:bg-[var(--ms-accent-hover)] transition-colors"
                      >
                        Explorar produtos
                      </LocalizedClientLink>
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

export default CartDropdown
