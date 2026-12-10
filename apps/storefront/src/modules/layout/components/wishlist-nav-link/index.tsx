"use client"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { Heart } from "lucide-react"
import { useEffect, useState } from "react"

export const FAVORITES_STORAGE_KEY = "mystore_favorites_v1"
export const LEGACY_FAVORITES_STORAGE_KEY = "myshop_favorites_v1"
export const FAVORITES_UPDATED_EVENT = "mystore:favorites-updated"

export function readFavoriteIds(): string[] {
  if (typeof window === "undefined") return []
  try {
    const raw =
      window.localStorage.getItem(FAVORITES_STORAGE_KEY) ||
      window.localStorage.getItem(LEGACY_FAVORITES_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === "string")
      : []
  } catch {
    return []
  }
}

export default function WishlistNavLink() {
  const [count, setCount] = useState(0)
  const prefersReducedMotion = useReducedMotion()

  useEffect(() => {
    const sync = () => setCount(readFavoriteIds().length)
    sync()
    window.addEventListener(FAVORITES_UPDATED_EVENT, sync)
    window.addEventListener("storage", sync)
    return () => {
      window.removeEventListener(FAVORITES_UPDATED_EVENT, sync)
      window.removeEventListener("storage", sync)
    }
  }, [])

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
