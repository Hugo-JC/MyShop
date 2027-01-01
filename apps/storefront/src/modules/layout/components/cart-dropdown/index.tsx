"use client"

import { retrieveCart } from "@lib/data/cart"
import {
  CART_EASE,
  CART_EASE_OUT,
  CART_UPDATED_EVENT,
  CartFeedbackType,
  CartMutationAction,
  CartUpdatedDetail,
  computeSafeCartCount,
  countCartItems,
  formatCartCountLabel,
  resolveCartFeedback,
  sortCartItemsNewestFirst,
} from "@lib/util/cart-events"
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
import { useEffect, useMemo, useRef, useState } from "react"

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
  const [removingIds, setRemovingIds] = useState<Set<string>>(() => new Set())
  const [cartDropdownOpen, setCartDropdownOpen] = useState(false)
  const [pulseState, setPulseState] = useState<{
    key: number
    type: CartFeedbackType
  }>({ key: 0, type: "none" })

  const timerRef = useRef<number | null>(null)
  const pendingActionRef = useRef<CartMutationAction | undefined>(undefined)
  const pathname = usePathname()

  // Clear optimistic override when fresh serverCart arrives from router.refresh()
  useEffect(() => {
    setOverrideCart(undefined)
    setOptimisticDelta(0)
    setRemovingIds((prev) => (prev.size === 0 ? prev : new Set()))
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

      if (detail?.action) {
        pendingActionRef.current = detail.action
      }

      if (detail?.lineId && detail.action === "remove") {
        setRemovingIds((prev) => {
          if (!prev.has(detail.lineId!)) return prev
          const next = new Set(prev)
          next.delete(detail.lineId!)
          return next
        })
      }

      if (detail?.cart) {
        setOverrideCart(detail.cart)
        setOptimisticDelta(0)
        return
      }

      if (typeof detail?.delta === "number" && detail.delta !== 0) {
        setOptimisticDelta((prev) => prev + detail.delta!)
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
  const totalItems = computeSafeCartCount(
    countCartItems(cartState),
    optimisticDelta
  )
  const subtotal = cartState?.subtotal ?? 0
  const sortedItems = useMemo(
    () => sortCartItemsNewestFirst(cartState?.items),
    [cartState?.items]
  )

  const prevTotalRef = useRef<number | null>(null)

  useEffect(() => {
    if (prevTotalRef.current === null) {
      prevTotalRef.current = totalItems
      return
    }

    const prev = prevTotalRef.current
    prevTotalRef.current = totalItems

    const feedback = resolveCartFeedback({
      prevTotal: prev,
      nextTotal: totalItems,
      explicitAction: pendingActionRef.current,
    })
    pendingActionRef.current = undefined

    if (feedback !== "none") {
      setPulseState((curr) => ({ key: curr.key + 1, type: feedback }))
      if (feedback === "add" && !pathname?.includes("/cart")) {
        timedOpen()
      }
    }
  }, [totalItems, pathname])

  const markRemoving = (id: string) => {
    setRemovingIds((prev) => {
      const next = new Set(prev)
      next.add(id)
      return next
    })
  }

  const unmarkRemoving = (id: string) => {
    setRemovingIds((prev) => {
      if (!prev.has(id)) return prev
      const next = new Set(prev)
      next.delete(id)
      return next
    })
  }

  const bagAnimate =
    prefersReducedMotion || pulseState.key === 0
      ? { scale: 1, rotate: 0, y: 0 }
      : pulseState.type === "add"
        ? { scale: [1, 1.22, 0.94, 1], rotate: [0, -8, 6, 0], y: [0, -2, 0] }
        : pulseState.type === "remove"
          ? { scale: [1, 0.86, 1.03, 1], rotate: [0, 5, -3, 0], y: [0, 1.5, 0] }
          : { scale: [1, 1.12, 1], rotate: 0, y: 0 }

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
              ? `Carrinho (${formatCartCountLabel(totalItems)})`
              : "Carrinho (vazio)"
          }
          data-testid="nav-cart-link"
          data-cart-feedback={pulseState.type}
        >
          <motion.span
            key={`bag-${pulseState.key}`}
            initial={false}
            animate={bagAnimate}
            transition={{ duration: 0.34, ease: CART_EASE }}
            className="relative inline-flex items-center justify-center"
          >
            <ShoppingBag className="w-[18px] h-[18px]" strokeWidth={1.85} />
            <AnimatePresence>
              {!prefersReducedMotion &&
                pulseState.key > 0 &&
                (pulseState.type === "add" || pulseState.type === "remove") && (
                  <motion.span
                    key={`halo-${pulseState.key}`}
                    aria-hidden="true"
                    initial={{ scale: 0.72, opacity: 0.7 }}
                    animate={{
                      scale: pulseState.type === "add" ? 2.15 : 1.75,
                      opacity: 0,
                    }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.45, ease: "easeOut" }}
                    className={`pointer-events-none absolute -top-1.5 -right-2 h-[17px] w-[17px] rounded-full border-2 ${
                      pulseState.type === "add"
                        ? "border-[var(--ms-accent)]"
                        : "border-[var(--ms-fg-muted)]"
                    }`}
                  />
                )}
            </AnimatePresence>
            <motion.span
              key={`badge-${totalItems}`}
              initial={
                !prefersReducedMotion && pulseState.key > 0
                  ? {
                      scale: pulseState.type === "remove" ? 0.65 : 1.4,
                      y: pulseState.type === "remove" ? 2 : -2,
                      opacity: 0.85,
                    }
                  : false
              }
              animate={{ scale: 1, y: 0, opacity: 1 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { type: "spring", stiffness: 520, damping: 24 }
              }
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
            {formatCartCountLabel(totalItems)} no carrinho
          </span>
        </LocalizedClientLink>

        <AnimatePresence>
          {cartDropdownOpen && (
            <motion.div
              initial={
                prefersReducedMotion ? false : { opacity: 0, y: 6, scale: 0.985 }
              }
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={
                prefersReducedMotion
                  ? undefined
                  : { opacity: 0, y: 4, scale: 0.985 }
              }
              transition={{ duration: 0.18, ease: CART_EASE_OUT }}
              className="hidden small:block absolute top-[calc(100%+1px)] right-0 bg-[var(--ms-bg-surface)] border border-[var(--ms-border-subtle)] rounded-b-[var(--ms-radius)] shadow-lg w-[420px] text-[var(--ms-fg-primary)] origin-top-right overflow-hidden"
              data-testid="nav-cart-dropdown"
            >
              <div className="p-4 flex items-center justify-between border-b border-[var(--ms-border-subtle)]">
                <h3 className="text-base font-semibold">Carrinho</h3>
                <motion.span
                  key={`dropdown-count-${totalItems}`}
                  initial={
                    prefersReducedMotion ? false : { opacity: 0.4, y: -3 }
                  }
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18, ease: CART_EASE_OUT }}
                  className="text-xs text-[var(--ms-fg-muted)] tabular-nums"
                >
                  {formatCartCountLabel(totalItems)}
                </motion.span>
              </div>
              <AnimatePresence mode="wait" initial={false}>
                {sortedItems.length > 0 && cartState ? (
                  <motion.div
                    key="populated"
                    initial={prefersReducedMotion ? false : { opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={prefersReducedMotion ? undefined : { opacity: 0 }}
                    transition={{ duration: 0.16, ease: CART_EASE_OUT }}
                  >
                    <div className="overflow-y-scroll overflow-x-hidden max-h-[402px] px-4 py-4 grid grid-cols-1 gap-y-6 no-scrollbar">
                      <AnimatePresence initial={false} mode="popLayout">
                        {sortedItems.map((item) => {
                          const isRemoving = removingIds.has(item.id)
                          return (
                            <motion.div
                              layout="position"
                              key={item.id}
                              initial={
                                prefersReducedMotion
                                  ? false
                                  : { opacity: 0, y: -10, scale: 0.98 }
                              }
                              animate={{
                                opacity: isRemoving ? 0.42 : 1,
                                x: isRemoving && !prefersReducedMotion ? -8 : 0,
                                y: 0,
                                scale:
                                  isRemoving && !prefersReducedMotion
                                    ? 0.98
                                    : 1,
                              }}
                              exit={
                                prefersReducedMotion
                                  ? { opacity: 0 }
                                  : {
                                      opacity: 0,
                                      x: 24,
                                      scale: 0.95,
                                      transition: {
                                        duration: 0.2,
                                        ease: "easeIn",
                                      },
                                    }
                              }
                              transition={{
                                duration: 0.2,
                                ease: CART_EASE_OUT,
                              }}
                              className="grid grid-cols-[96px_1fr] gap-x-4"
                              data-testid="cart-item"
                              data-removing={isRemoving ? "true" : "false"}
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
                                  itemTitle={item.title}
                                  quantity={item.quantity}
                                  onDeleteStart={() => markRemoving(item.id)}
                                  onDeleteError={() => unmarkRemoving(item.id)}
                                  className="mt-1"
                                  data-testid="cart-item-remove-button"
                                >
                                  Remover
                                </DeleteButton>
                              </div>
                            </motion.div>
                          )
                        })}
                      </AnimatePresence>
                    </div>
                    <div className="p-4 border-t border-[var(--ms-border-subtle)] flex flex-col gap-y-4 text-small-regular">
                      <div className="flex items-center justify-between">
                        <span className="text-[var(--ms-fg-primary)] font-semibold">
                          Subtotal{" "}
                          <span className="font-normal text-[var(--ms-fg-muted)]">
                            (sem taxas)
                          </span>
                        </span>
                        <motion.span
                          key={`subtotal-${subtotal}`}
                          initial={
                            prefersReducedMotion
                              ? false
                              : { opacity: 0.45, y: -4, scale: 0.97 }
                          }
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          transition={{ duration: 0.2, ease: CART_EASE_OUT }}
                          className="text-base font-semibold tabular-nums"
                          data-testid="cart-subtotal"
                          data-value={subtotal}
                        >
                          {convertToLocale({
                            amount: subtotal,
                            currency_code: cartState.currency_code,
                          })}
                        </motion.span>
                      </div>
                      <LocalizedClientLink
                        href="/cart"
                        onClick={close}
                        className="flex w-full items-center justify-center rounded-[var(--ms-radius)] bg-[var(--ms-accent)] px-4 py-3 text-sm font-semibold text-[var(--ms-accent-fg)] hover:bg-[var(--ms-accent-hover)] transition-[background-color,transform] duration-150 active:scale-[0.985]"
                        data-testid="go-to-cart-button"
                      >
                        Ir para o carrinho
                      </LocalizedClientLink>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="empty"
                    initial={
                      prefersReducedMotion ? false : { opacity: 0, y: 8 }
                    }
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
                    transition={{ duration: 0.2, ease: CART_EASE_OUT }}
                  >
                    <div className="flex py-14 flex-col gap-y-4 items-center justify-center">
                      <div className="bg-[var(--ms-bg-subtle)] text-xs font-semibold flex items-center justify-center w-8 h-8 rounded-full text-[var(--ms-fg-muted)] tabular-nums">
                        <span>0</span>
                      </div>
                      <span className="text-sm text-[var(--ms-fg-muted)]">
                        O seu carrinho está vazio.
                      </span>
                      <div>
                        <LocalizedClientLink
                          href="/mystore"
                          onClick={close}
                          className="inline-flex items-center justify-center rounded-[var(--ms-radius)] bg-[var(--ms-accent)] px-4 py-2 text-sm font-semibold text-[var(--ms-accent-fg)] hover:bg-[var(--ms-accent-hover)] transition-[background-color,transform] duration-150 active:scale-[0.985]"
                        >
                          Explorar produtos
                        </LocalizedClientLink>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

export default CartDropdown
