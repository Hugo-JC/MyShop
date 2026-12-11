"use client"

import {
  FAVORITES_STORAGE_KEY,
  FAVORITES_UPDATED_EVENT,
  LEGACY_FAVORITES_STORAGE_KEY,
  readFavoriteIds,
  useWishlistIds,
} from "@lib/data/wishlist-client"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { Heart } from "lucide-react"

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

  return (
    <LocalizedClientLink
      href="/favoritos"
      aria-label={count > 0 ? `Favoritos (${count})` : "Favoritos"}
      className="relative inline-flex items-center justify-center h-10 w-10 rounded-md text-[var(--ms-fg-primary)] hover:bg-[var(--ms-bg-subtle)] transition-colors duration-150"
      data-testid="nav-wishlist-link"
    >
      <Heart
        className={`w-[18px] h-[18px] transition-colors ${
          count > 0 ? "text-rose-600" : ""
        }`}
        strokeWidth={1.85}
      />
      <span className="sr-only" aria-live="polite">
        {count} produtos nos favoritos
      </span>
      <AnimatePresence>
        {count > 0 && (
          <motion.span
            key={count}
            initial={prefersReducedMotion ? false : { scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.6, opacity: 0 }}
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
