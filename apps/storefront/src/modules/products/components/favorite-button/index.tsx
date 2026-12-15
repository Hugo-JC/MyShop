"use client"

import { Heart } from "@medusajs/icons"
import {
  toggleWishlistFavorite,
  useWishlistIds,
} from "@lib/data/wishlist-client"
import { useTenantSlug } from "@lib/tenant-context"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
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
  const prefersReducedMotion = useReducedMotion()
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
      <motion.button
        type="button"
        data-no-progress
        onPointerDown={stopEventPropagation}
        onMouseDown={stopEventPropagation}
        onTouchStart={stopEventPropagation}
        onClick={handleToggle}
        whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
        aria-pressed={isFavorite}
        aria-label={
          isFavorite
            ? `Remover ${productTitle} dos favoritos`
            : `Adicionar ${productTitle} aos favoritos`
        }
        data-testid="favorite-button"
        className={`relative z-30 pointer-events-auto w-full h-11 rounded-[var(--ms-radius)] border px-4 inline-flex items-center justify-center gap-2 text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ms-fg-primary)] ${
          isFavorite
            ? "border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100"
            : "border-[var(--ms-border-subtle)] bg-[var(--ms-bg-surface)] text-[var(--ms-fg-primary)] hover:border-[var(--ms-fg-primary)]"
        } ${className}`}
      >
        <motion.span
          key={burstKey}
          initial={false}
          animate={
            !prefersReducedMotion && isFavorite && burstKey > 0
              ? { scale: [1, 1.38, 0.9, 1.05] }
              : { scale: 1 }
          }
          transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
          className="inline-flex items-center justify-center"
        >
          <Heart
            className={`w-4 h-4 transition-colors duration-200 ${
              isFavorite ? "text-rose-600 [&_path]:fill-rose-600" : "text-current"
            }`}
          />
        </motion.span>
        <span>{isFavorite ? "Nos favoritos" : "Adicionar aos favoritos"}</span>
      </motion.button>
    )
  }

  return (
    <motion.button
      type="button"
      data-no-progress
      onPointerDown={stopEventPropagation}
      onMouseDown={stopEventPropagation}
      onTouchStart={stopEventPropagation}
      onClick={handleToggle}
      whileHover={prefersReducedMotion ? undefined : { scale: 1.08 }}
      whileTap={prefersReducedMotion ? undefined : { scale: 0.86 }}
      aria-pressed={isFavorite}
      aria-label={
        isFavorite
          ? `Remover ${productTitle} dos favoritos`
          : `Marcar ${productTitle} como favorito`
      }
      data-testid="favorite-button"
      className={`relative z-30 pointer-events-auto h-10 w-10 rounded-full inline-flex items-center justify-center border cursor-pointer select-none transition-colors duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ms-fg-primary)] ${
        isFavorite
          ? "bg-white border-rose-200 text-rose-600 shadow-sm"
          : "bg-white/90 backdrop-blur-sm border-black/[0.06] text-zinc-700 shadow-sm hover:bg-white hover:text-[#09090B] hover:border-black/15"
      } ${className}`}
    >
      <AnimatePresence>
        {!prefersReducedMotion && isFavorite && burstKey > 0 && (
          <motion.span
            key={burstKey}
            aria-hidden="true"
            initial={{ scale: 0.65, opacity: 0.7 }}
            animate={{ scale: 1.75, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45, ease: "easeOut" }}
            className="pointer-events-none absolute inset-0 rounded-full border-2 border-rose-500"
          />
        )}
      </AnimatePresence>

      <motion.span
        key={burstKey > 0 ? `pop-${burstKey}` : "idle"}
        initial={false}
        animate={
          !prefersReducedMotion && isFavorite && burstKey > 0
            ? { scale: [0.85, 1.4, 0.9, 1.08, 1] }
            : { scale: isFavorite ? 1.05 : 1 }
        }
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="inline-flex items-center justify-center"
      >
        <Heart
          className={`w-[18px] h-[18px] transition-colors duration-200 ${
            isFavorite
              ? "text-rose-600 [&_path]:fill-rose-600"
              : "text-current"
          } ${burstKey > 0 && isFavorite ? "ms-heart-pop" : ""}`}
        />
      </motion.span>
    </motion.button>
  )
}
