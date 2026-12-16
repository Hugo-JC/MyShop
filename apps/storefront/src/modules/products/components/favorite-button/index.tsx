"use client"

import { Heart } from "@medusajs/icons"
import {
  toggleWishlistFavorite,
  useWishlistIds,
} from "@lib/data/wishlist-client"
import { useTenantSlug } from "@lib/tenant-context"
import { useParams, useRouter } from "next/navigation"
import React, { useState } from "react"
import { toast } from "sonner"

type FavoriteButtonProps = {
  productId: string
  productTitle: string
  variant?: "icon" | "button"
  className?: string
}

export default function FavoriteButton({
  productId,
  productTitle,
  variant = "icon",
  className = "",
}: FavoriteButtonProps) {
  const { favoriteIds } = useWishlistIds()
  const isFavorite = favoriteIds.includes(productId)
  const [burstKey, setBurstKey] = useState(0)
  const [isSyncing, setIsSyncing] = useState(false)
  const router = useRouter()
  const params = useParams<{ countryCode?: string }>()
  const tenantSlug = useTenantSlug()
  const countryCode = params?.countryCode || "dk"

  const stopEventPropagation = (e: React.SyntheticEvent) => {
    e.stopPropagation()
  }

  const handleToggle = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault()
    e.stopPropagation()
    if (isSyncing) return

    const willActivate = !isFavorite
    if (willActivate) {
      setBurstKey((prev) => prev + 1)
      toast.success(`${productTitle} adicionado aos favoritos`, {
        action: {
          label: "Ver favoritos",
          onClick: () => router.push(`/${tenantSlug}/${countryCode}/favoritos`),
        },
      })
    } else {
      toast(`${productTitle} removido dos favoritos`)
    }

    setIsSyncing(true)
    try {
      await toggleWishlistFavorite(productId)
    } finally {
      setIsSyncing(false)
    }
  }

  if (variant === "button") {
    return (
      <button
        type="button"
        data-no-progress
        onPointerDown={stopEventPropagation}
        onMouseDown={stopEventPropagation}
        onTouchStart={stopEventPropagation}
        onClick={handleToggle}
        aria-pressed={isFavorite}
        aria-label={
          isFavorite
            ? `Remover ${productTitle} dos favoritos`
            : `Adicionar ${productTitle} aos favoritos`
        }
        data-testid="favorite-button"
        className={`relative z-30 pointer-events-auto w-full h-11 rounded-[var(--ms-radius)] border px-4 inline-flex items-center justify-center gap-2 text-sm font-medium transition-[colors,transform] duration-200 ease-smooth active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ms-fg-primary)] ${
          isFavorite
            ? "border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100"
            : "border-[var(--ms-border-subtle)] bg-[var(--ms-bg-surface)] text-[var(--ms-fg-primary)] hover:border-[var(--ms-fg-primary)]"
        } ${className}`}
      >
        <span
          key={burstKey}
          className={`inline-flex items-center justify-center ${
            burstKey > 0 && isFavorite ? "ms-heart-pop" : ""
          }`}
        >
          <Heart
            className={`w-4 h-4 transition-colors duration-200 ${
              isFavorite ? "text-rose-600 [&_path]:fill-rose-600" : "text-current"
            }`}
          />
        </span>
        <span>{isFavorite ? "Nos favoritos" : "Adicionar aos favoritos"}</span>
      </button>
    )
  }

  return (
    <button
      type="button"
      data-no-progress
      onPointerDown={stopEventPropagation}
      onMouseDown={stopEventPropagation}
      onTouchStart={stopEventPropagation}
      onClick={handleToggle}
      aria-pressed={isFavorite}
      aria-label={
        isFavorite
          ? `Remover ${productTitle} dos favoritos`
          : `Marcar ${productTitle} como favorito`
      }
      data-testid="favorite-button"
      className={`relative z-30 pointer-events-auto h-10 w-10 rounded-full inline-flex items-center justify-center border cursor-pointer select-none transition-[colors,transform,border-color,background-color] duration-200 ease-out-expo hover:scale-[1.08] active:scale-[0.88] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ms-fg-primary)] ${
        isFavorite
          ? "bg-white border-rose-200 text-rose-600 shadow-sm"
          : "bg-white/90 backdrop-blur-sm border-black/[0.06] text-zinc-700 shadow-sm hover:bg-white hover:text-[#09090B] hover:border-black/15"
      } ${className}`}
    >
      <span
        key={burstKey > 0 ? `pop-${burstKey}` : "idle"}
        className={`inline-flex items-center justify-center transition-transform duration-200 ${
          isFavorite ? "scale-105" : "scale-100"
        }`}
      >
        <Heart
          className={`w-[18px] h-[18px] transition-colors duration-200 ${
            isFavorite
              ? "text-rose-600 [&_path]:fill-rose-600"
              : "text-current"
          } ${burstKey > 0 && isFavorite ? "ms-heart-pop" : ""}`}
        />
      </span>
    </button>
  )
}
