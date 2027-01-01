"use client"

import {
  toggleWishlistFavorite,
  useWishlistIds,
} from "@lib/data/wishlist-client"
import { useTenantSlug } from "@lib/tenant-context"
import { CART_EASE, CART_EASE_OUT } from "@lib/util/cart-events"
import { Heart } from "@medusajs/icons"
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
  const prefersReducedMotion = useReducedMotion()
  const { favoriteIds } = useWishlistIds()
  const isFavorite = favoriteIds.includes(productId)
  const [pulseState, setPulseState] = useState<{
    key: number
    action: "add" | "remove" | "none"
  }>({ key: 0, action: "none" })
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
    setPulseState((prev) => ({
      key: prev.key + 1,
      action: willActivate ? "add" : "remove",
    }))

    if (willActivate) {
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

  const heartAnimate =
    prefersReducedMotion || pulseState.key === 0
      ? { scale: 1 }
      : pulseState.action === "add"
        ? { scale: [1, 1.38, 0.92, 1.05, 1] }
        : { scale: [1, 0.78, 1.04, 1] }

  if (variant === "button") {
    return (
      <div className={`relative w-full ${className}`}>
        <AnimatePresence>
          {!prefersReducedMotion &&
            pulseState.key > 0 &&
            pulseState.action === "add" &&
            isFavorite && (
              <motion.span
                key={`fav-btn-burst-${pulseState.key}`}
                aria-hidden="true"
                initial={{ scaleX: 1, scaleY: 1, opacity: 0.55 }}
                animate={{ scaleX: 1.045, scaleY: 1.28, opacity: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.45, ease: CART_EASE_OUT }}
                className="pointer-events-none absolute inset-0 rounded-[var(--ms-radius)] border-2 border-rose-400"
              />
            )}
        </AnimatePresence>

        <motion.button
          type="button"
          data-no-progress
          onPointerDown={stopEventPropagation}
          onMouseDown={stopEventPropagation}
          onTouchStart={stopEventPropagation}
          onClick={handleToggle}
          disabled={isSyncing}
          aria-pressed={isFavorite}
          aria-label={
            isFavorite
              ? `Remover ${productTitle} dos favoritos`
              : `Adicionar ${productTitle} aos favoritos`
          }
          data-testid="favorite-button"
          whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
          className={`relative z-30 pointer-events-auto w-full h-11 rounded-[var(--ms-radius)] border px-4 inline-flex items-center justify-center gap-2 text-sm font-medium transition-[background-color,border-color,color] duration-200 ease-smooth cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ms-fg-primary)] disabled:cursor-wait ${
            isFavorite
              ? "border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100"
              : "border-[var(--ms-border-subtle)] bg-[var(--ms-bg-surface)] text-[var(--ms-fg-primary)] hover:border-[var(--ms-fg-primary)]"
          }`}
        >
          <motion.span
            key={`heart-btn-${pulseState.key}`}
            initial={false}
            animate={heartAnimate}
            transition={{ duration: 0.34, ease: CART_EASE }}
            className="inline-flex items-center justify-center"
          >
            <Heart
              className={`w-4 h-4 transition-colors duration-200 ${
                isFavorite
                  ? "text-rose-600 [&_path]:fill-rose-600"
                  : "text-current"
              }`}
            />
          </motion.span>
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={isFavorite ? "fav-on" : "fav-off"}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4 }}
              transition={{ duration: 0.14, ease: CART_EASE_OUT }}
            >
              {isFavorite ? "Nos favoritos" : "Adicionar aos favoritos"}
            </motion.span>
          </AnimatePresence>
        </motion.button>
      </div>
    )
  }

  return (
    <div className={`relative h-10 w-10 ${className}`}>
      <AnimatePresence>
        {!prefersReducedMotion &&
          pulseState.key > 0 &&
          pulseState.action === "add" &&
          isFavorite && (
            <motion.span
              key={`fav-ring-${pulseState.key}`}
              aria-hidden="true"
              initial={{ scale: 0.85, opacity: 0.7 }}
              animate={{ scale: 1.75, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.45, ease: CART_EASE_OUT }}
              className="pointer-events-none absolute inset-0 rounded-full border-2 border-rose-400"
            />
          )}
      </AnimatePresence>

      <motion.button
        type="button"
        data-no-progress
        onPointerDown={stopEventPropagation}
        onMouseDown={stopEventPropagation}
        onTouchStart={stopEventPropagation}
        onClick={handleToggle}
        disabled={isSyncing}
        aria-pressed={isFavorite}
        aria-label={
          isFavorite
            ? `Remover ${productTitle} dos favoritos`
            : `Marcar ${productTitle} como favorito`
        }
        data-testid="favorite-button"
        whileTap={prefersReducedMotion ? undefined : { scale: 0.88 }}
        className={`relative z-30 pointer-events-auto h-10 w-10 rounded-full inline-flex items-center justify-center border cursor-pointer select-none transition-[color,border-color,background-color] duration-200 ease-out-expo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ms-fg-primary)] disabled:cursor-wait ${
          isFavorite
            ? "bg-white border-transparent text-rose-600 shadow-sm"
            : "bg-white border-transparent text-zinc-700 hover:text-[#0A0A0A]"
        }`}
      >
        <motion.span
          key={`heart-icon-${pulseState.key}`}
          initial={false}
          animate={heartAnimate}
          transition={{ duration: 0.34, ease: CART_EASE }}
          className="inline-flex items-center justify-center"
        >
          <Heart
            className={`w-[18px] h-[18px] transition-colors duration-200 ${
              isFavorite
                ? "text-rose-600 [&_path]:fill-rose-600"
                : "text-current"
            }`}
          />
        </motion.span>
      </motion.button>
    </div>
  )
}
