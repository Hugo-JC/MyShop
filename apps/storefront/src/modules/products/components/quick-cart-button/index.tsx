"use client"

import { addToCart } from "@lib/data/cart"
import { notifyCartUpdated } from "@lib/util/cart-events"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { Check, PlusMini, ShoppingCart, Spinner } from "@medusajs/icons"
import { useParams, useRouter } from "next/navigation"
import React, { useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { Button } from "@modules/common/components/ui"

type QuickCartButtonProps = {
  variantId?: string
  productTitle: string
}

export default function QuickCartButton({
  variantId,
  productTitle,
}: QuickCartButtonProps) {
  const { countryCode } = useParams<{ countryCode?: string }>()
  const router = useRouter()
  const prefersReducedMotion = useReducedMotion()
  const [status, setStatus] = useState<"idle" | "loading" | "added">("idle")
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

    const activeCountry = countryCode || "ao"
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
          onClick: () => router.push(`/${activeCountry}/cart`),
        },
      })
      resetTimerRef.current = window.setTimeout(() => setStatus("idle"), 1600)
    } catch {
      setStatus("idle")
      toast.error("Nao foi possivel adicionar ao carrinho")
    }
  }

  return (
    <Button
      type="button"
      variant="unstyled"
      size="icon"
      data-no-progress
      onPointerDown={stopEventPropagation}
      onMouseDown={stopEventPropagation}
      onTouchStart={stopEventPropagation}
      onClick={handleQuickAdd}
      disabled={status === "loading"}
      aria-label={`Adicionar ${productTitle} ao carrinho`}
      data-testid="quick-cart-button"
      data-status={status}
      className="ms-quick-cart-button group relative shrink-0 justify-start overflow-hidden rounded-full gap-0 cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ms-fg-primary)]"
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
            className="pointer-events-none absolute inset-0 rounded-full border-2 border-[var(--ms-accent)]"
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {!prefersReducedMotion && status === "added" && burstKey > 0 && (
          <motion.span
            key={`plus-${burstKey}`}
            aria-hidden="true"
            initial={{ y: 0, opacity: 0, scale: 0.85 }}
            animate={{
              y: -22,
              opacity: [0, 1, 0],
              scale: [0.85, 1.05, 0.95],
            }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none absolute -top-1 left-1/2 -translate-x-1/2 rounded-full bg-[var(--ms-accent)] px-1.5 py-0.5 text-[10px] font-bold leading-none text-[var(--ms-accent-fg)] shadow-sm tabular-nums"
          >
            +1
          </motion.span>
        )}
      </AnimatePresence>

      <AnimatePresence mode="wait" initial={false}>
        {status === "loading" ? (
          <motion.span
            key="loading"
            initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.7 }}
            transition={{ duration: 0.14 }}
            className="relative inline-flex h-11 w-11 shrink-0 items-center justify-center"
          >
            <Spinner className="h-[18px] w-[18px] animate-spin" />
          </motion.span>
        ) : status === "added" ? (
          <motion.span
            key="added"
            initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.45 }}
            animate={
              prefersReducedMotion
                ? { opacity: 1, scale: 1 }
                : { opacity: 1, scale: [0.45, 1.25, 1] }
            }
            exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.7 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="relative inline-flex h-11 w-11 shrink-0 items-center justify-center"
          >
            <Check className="h-[18px] w-[18px]" />
          </motion.span>
        ) : (
          <motion.span
            key="idle"
            initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.8 }}
            transition={{ duration: 0.14 }}
            className="relative inline-flex h-11 w-11 shrink-0 items-center justify-center"
          >
            <ShoppingCart className="h-[18px] w-[18px]" />
            <PlusMini className="ms-quick-cart-plus absolute right-[3px] top-[3px] h-3 w-3" />
          </motion.span>
        )}
      </AnimatePresence>
      <span className="ms-quick-cart-label absolute left-[3.25rem] whitespace-nowrap text-xs font-semibold">
        {status === "loading"
          ? "Adding..."
          : status === "added"
          ? "Added"
          : "Add to Cart"}
      </span>
      <span className="sr-only" aria-live="polite">
        {status === "added" ? `${productTitle} adicionado ao carrinho` : ""}
      </span>
    </Button>
  )
}
