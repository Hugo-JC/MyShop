"use client"

import { addToCart } from "@lib/data/cart"
import { notifyCartUpdated } from "@lib/util/cart-events"
import { Check, ShoppingCart, Spinner } from "@medusajs/icons"
import { PlusCartIcon } from "@modules/common/components/ui"
import { useTenantSlug } from "@lib/tenant-context"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { useParams, useRouter } from "next/navigation"
import React, { useEffect, useRef, useState } from "react"
import { toast } from "sonner"

type QuickCartButtonProps = {
  variantId?: string
  productTitle: string
}

export default function QuickCartButton({
  variantId,
  productTitle,
}: QuickCartButtonProps) {
  const { countryCode } = useParams<{ countryCode?: string }>()
  const tenantSlug = useTenantSlug()
  const router = useRouter()
  const prefersReducedMotion = useReducedMotion()
  const [status, setStatus] = useState<"idle" | "loading" | "added">("idle")
  const [isHovered, setIsHovered] = useState(false)
  const [burstKey, setBurstKey] = useState(0)
  const resetTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current)
      }
    }
  }, [])

  if (!variantId) {
    return null
  }

  const isExpanded = status === "idle" && isHovered

  const stopEventPropagation = (e: React.SyntheticEvent) => {
    e.stopPropagation()
  }

  const handleQuickAdd = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault()
    e.stopPropagation()
    if (status === "loading") return

    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current)
    }

    const activeCountry = countryCode || "dk"
    setStatus("loading")
    try {
      const updatedCart = await addToCart({
        variantId,
        quantity: 1,
        countryCode: activeCountry,
      })
      setStatus("added")
      setBurstKey((prev) => prev + 1)
      notifyCartUpdated({ cart: updatedCart ?? undefined, delta: 1 })
      router.refresh()
      toast.success(`${productTitle} adicionado ao carrinho`, {
        action: {
          label: "Ver carrinho",
          onClick: () => router.push(`/${tenantSlug}/${activeCountry}/cart`),
        },
      })
      resetTimerRef.current = window.setTimeout(() => setStatus("idle"), 1600)
    } catch {
      setStatus("idle")
      toast.error("Nao foi possivel adicionar ao carrinho")
    }
  }

  return (
    <div className="relative h-10 w-10 shrink-0">
      <motion.button
        type="button"
        data-no-progress
        onPointerDown={stopEventPropagation}
        onMouseDown={stopEventPropagation}
        onTouchStart={stopEventPropagation}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onFocus={() => setIsHovered(true)}
        onBlur={() => setIsHovered(false)}
        onClick={handleQuickAdd}
        initial={false}
        animate={{
          width: isExpanded ? 136 : 40,
        }}
        whileTap={prefersReducedMotion ? undefined : { scale: 0.94 }}
        transition={
          prefersReducedMotion
            ? { duration: 0 }
            : { duration: 0.24, ease: [0.16, 1, 0.3, 1] }
        }
        aria-label={`Add ${productTitle} to Cart`}
        data-testid="quick-cart-button"
        data-status={status}
        data-expanded={isExpanded ? "true" : "false"}
        className="absolute right-0 top-0 z-20 h-10 rounded-full bg-[#09090B] text-white hover:bg-[#18181B] shadow-sm inline-flex items-center justify-center overflow-hidden cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#09090B] focus-visible:ring-offset-2"
      >
        <AnimatePresence>
          {!prefersReducedMotion && status === "added" && burstKey > 0 && (
            <motion.span
              key={`ring-${burstKey}`}
              aria-hidden="true"
              initial={{ scale: 0.65, opacity: 0.75 }}
              animate={{ scale: 1.85, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.48, ease: "easeOut" }}
              className="pointer-events-none absolute inset-0 rounded-full border-2 border-[#09090B]"
            />
          )}
        </AnimatePresence>

        <AnimatePresence mode="wait" initial={false}>
          {status === "loading" ? (
            <motion.span
              key="loading"
              initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.7 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={
                prefersReducedMotion ? undefined : { opacity: 0, scale: 0.7 }
              }
              transition={{ duration: 0.14 }}
              className="inline-flex items-center justify-center"
            >
              <Spinner className="w-4 h-4 animate-spin" />
            </motion.span>
          ) : status === "added" ? (
            <motion.span
              key="added"
              initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.5 }}
              animate={
                prefersReducedMotion
                  ? { opacity: 1, scale: 1 }
                  : { opacity: 1, scale: [0.5, 1.2, 1] }
              }
              exit={
                prefersReducedMotion ? undefined : { opacity: 0, scale: 0.7 }
              }
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="inline-flex items-center justify-center"
            >
              <Check className="w-4 h-4" />
            </motion.span>
          ) : isExpanded ? (
            <motion.span
              key="expanded"
              initial={prefersReducedMotion ? false : { opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, x: 8 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="inline-flex items-center justify-center gap-2 px-3.5 whitespace-nowrap"
            >
              <PlusCartIcon />
              <span className="text-xs font-semibold tracking-tight leading-none">
                Add to Cart
              </span>
            </motion.span>
          ) : (
            <motion.span
              key="idle"
              initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={
                prefersReducedMotion ? undefined : { opacity: 0, scale: 0.85 }
              }
              transition={{ duration: 0.14 }}
              className="inline-flex items-center justify-center"
            >
              <ShoppingCart className="w-[17px] h-[17px]" />
            </motion.span>
          )}
        </AnimatePresence>

        <span className="sr-only" aria-live="polite">
          {status === "added" ? `${productTitle} adicionado ao carrinho` : ""}
        </span>
      </motion.button>
    </div>
  )
}
