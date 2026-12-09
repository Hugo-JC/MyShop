"use client"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Heart } from "lucide-react"
import { useEffect, useState } from "react"

export const FAVORITES_STORAGE_KEY = "myshop_favorites_v1"
export const FAVORITES_UPDATED_EVENT = "myshop:favorites-updated"

export function readFavoriteIds(): string[] {
  if (typeof window === "undefined") return []
  try {
    const raw = window.localStorage.getItem(FAVORITES_STORAGE_KEY)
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
      href="/store"
      aria-label={
        count > 0 ? `Favoritos (${count}) e catalogo` : "Favoritos e catalogo"
      }
      className="relative hidden xsmall:inline-flex items-center justify-center h-9 w-9 rounded-md text-[var(--ms-fg-primary)] hover:bg-[var(--ms-bg-subtle)] transition-colors duration-150"
      data-testid="nav-wishlist-link"
    >
      <Heart className="w-[18px] h-[18px]" strokeWidth={1.85} />
      {count > 0 && (
        <span
          data-testid="nav-wishlist-count"
          className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[var(--ms-accent)] text-[var(--ms-accent-fg)] text-[10px] font-bold leading-4 text-center tabular-nums"
        >
          {count}
        </span>
      )}
    </LocalizedClientLink>
  )
}
