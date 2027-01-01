"use client"

import {
  FAVORITES_STORAGE_KEY,
  FAVORITES_UPDATED_EVENT,
  LEGACY_FAVORITES_STORAGE_KEY,
  readFavoriteIds,
  useWishlistIds,
} from "@lib/data/wishlist-client"
import { CART_EASE, CART_EASE_OUT } from "@lib/util/cart-events"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { Heart } from "lucide-react"
import { useEffect, useRef, useState } from "react"

export {
  FAVORITES_STORAGE_KEY,
  FAVORITES_UPDATED_EVENT,
  LEGACY_FAVORITES_STORAGE_KEY,
  readFavoriteIds,
}

export default function WishlistNavLink() {
  const { favoriteIds } = useWishlistIds()
  const count = favoriteIds.length
  const prefersReducedMotion = useReducedMotion()
  const prevCountRef = useRef<number | null>(null)
  const [pulseState, setPulseState] = useState<{
    key: number
    type: "add" | "remove" | "none"
  }>({ key: 0, type: "none" })

  useEffect(() => {
    if (prevCountRef.current === null) {
      prevCountRef.current = count
      return
    }
    const prev = prevCountRef.current
    prevCountRef.current = count

    if (count > prev) {
      setPulseState((curr) => ({ key: curr.key + 1, type: "add" }))
    } else if (count < prev) {
      setPulseState((curr) => ({ key: curr.key + 1, type: "remove" }))
    }
  }, [count])

  const heartAnimate =
    prefersReducedMotion || pulseState.key === 0
      ? { scale: 1, rotate: 0 }
      : pulseState.type === "add"
        ? { scale: [1, 1.28, 0.92, 1], rotate: [0, -8, 6, 0] }
        : { scale: [1, 0.84, 1.04, 1], rotate: [0, 4, -2, 0] }

  return (
    <LocalizedClientLink
      href="/favoritos"
      aria-label={count > 0 ? `Favoritos (${count})` : "Favoritos"}
      className="relative inline-flex items-center justify-center h-10 w-10 rounded-md text-[var(--ms-fg-primary)] hover:bg-[var(--ms-bg-subtle)] transition-colors duration-150"
      data-testid="nav-wishlist-link"
      data-wishlist-feedback={pulseState.type}
    >
      <motion.span
        key={`wish-heart-${pulseState.key}`}
        initial={false}
        animate={heartAnimate}
        transition={{ duration: 0.34, ease: CART_EASE }}
        className="relative inline-flex items-center justify-center"
      >
        <Heart
          className={`w-[18px] h-[18px] transition-colors duration-200 ${
            count > 0 ? "text-rose-600" : ""
          }`}
          strokeWidth={1.85}
        />
        <AnimatePresence>
          {!prefersReducedMotion &&
            pulseState.key > 0 &&
            pulseState.type === "add" && (
              <motion.span
                key={`wish-halo-${pulseState.key}`}
                aria-hidden="true"
                initial={{ scale: 0.7, opacity: 0.7 }}
                animate={{ scale: 2.1, opacity: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.45, ease: CART_EASE_OUT }}
                className="pointer-events-none absolute -top-2 -right-2.5 h-[17px] w-[17px] rounded-full border-2 border-rose-500"
              />
            )}
        </AnimatePresence>
      </motion.span>
      <span className="sr-only" aria-live="polite">
        {count} produtos nos favoritos
      </span>
      <AnimatePresence>
        {count > 0 && (
          <motion.span
            key={count}
            initial={
              prefersReducedMotion
                ? false
                : {
                    scale: pulseState.type === "remove" ? 0.65 : 1.35,
                    opacity: 0,
                  }
            }
            animate={{ scale: 1, opacity: 1 }}
            exit={
              prefersReducedMotion ? undefined : { scale: 0.6, opacity: 0 }
            }
            transition={{ type: "spring", stiffness: 500, damping: 24 }}
            data-testid="nav-wishlist-count"
            className="absolute top-0.5 right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[var(--ms-accent)] text-[var(--ms-accent-fg)] text-[10px] font-bold leading-[17px] text-center tabular-nums"
          >
            {count > 99 ? "99+" : count}
          </motion.span>
        )}
      </AnimatePresence>
    </LocalizedClientLink>
  )
}
