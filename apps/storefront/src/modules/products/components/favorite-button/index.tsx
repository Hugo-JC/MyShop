"use client"

import {
  FAVORITES_STORAGE_KEY,
  FAVORITES_UPDATED_EVENT,
  readFavoriteIds,
} from "@modules/layout/components/wishlist-nav-link"
import { Heart } from "lucide-react"
import { useEffect, useState } from "react"

type FavoriteButtonProps = {
  productId: string
  productTitle: string
}

export default function FavoriteButton({
  productId,
  productTitle,
}: FavoriteButtonProps) {
  const [isFavorite, setIsFavorite] = useState(false)
  const [justActivated, setJustActivated] = useState(false)

  useEffect(() => {
    const sync = () => {
      setIsFavorite(readFavoriteIds().includes(productId))
    }
    sync()
    window.addEventListener(FAVORITES_UPDATED_EVENT, sync)
    window.addEventListener("storage", sync)
    return () => {
      window.removeEventListener(FAVORITES_UPDATED_EVENT, sync)
      window.removeEventListener("storage", sync)
    }
  }, [productId])

  const handleToggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault()
    e.stopPropagation()

    const current = readFavoriteIds()
    const exists = current.includes(productId)
    const next = exists
      ? current.filter((id) => id !== productId)
      : [...current, productId]

    try {
      window.localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(next))
    } catch {
      // ignore quota/private mode errors
    }

    setIsFavorite(!exists)
    if (!exists) {
      setJustActivated(true)
      window.setTimeout(() => setJustActivated(false), 320)
    } else {
      setJustActivated(false)
    }
    window.dispatchEvent(new CustomEvent(FAVORITES_UPDATED_EVENT))
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-pressed={isFavorite}
      aria-label={
        isFavorite
          ? `Remover ${productTitle} dos favoritos`
          : `Marcar ${productTitle} como favorito`
      }
      data-testid="favorite-button"
      className={`h-8 w-8 rounded-full inline-flex items-center justify-center border transition-all duration-200 ease-out active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ms-fg-primary)] ${
        isFavorite
          ? "bg-white border-rose-200 text-rose-600 shadow-sm hover:scale-105"
          : "bg-white/95 border-zinc-200/90 text-zinc-600 shadow-sm hover:text-[#09090B] hover:border-zinc-400 hover:scale-105"
      }`}
    >
      <Heart
        strokeWidth={1.85}
        className={`w-4 h-4 transition-all duration-200 ease-out ${
          isFavorite
            ? "fill-rose-600 text-rose-600 scale-105"
            : "fill-transparent text-current scale-100"
        } ${justActivated ? "ms-heart-pop" : ""}`}
      />
    </button>
  )
}
