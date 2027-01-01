"use client"

import { addToCart } from "@lib/data/cart"
import { CART_EASE, CART_EASE_OUT, notifyCartUpdated } from "@lib/util/cart-events"
import { useTenantSlug } from "@lib/tenant-context"
import { Check, ShoppingCart, Spinner } from "@medusajs/icons"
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
  const prefersReducedMotion = useReducedMotion()
  const { countryCode } = useParams<{ countryCode?: string }>()
  const tenantSlug = useTenantSlug()
  const router = useRouter()
  const [status, setStatus] = useState<"idle" | "loading" | "added">("idle")
  const [burstKey, setBurstKey] = useState(0)
  const [isHovered, setIsHovered] = useState(false)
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
      setBurstKey((k) => k + 1)
      notifyCartUpdated({
        cart: updatedCart ?? undefined,
        action: "add",
        delta: 1,
        itemTitle: productTitle,
      })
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
      toast.error("Não foi possível adicionar ao carrinho")
    }
  }

  return (
    <div className="relative h-10 w-10 shrink-0">
      <AnimatePresence>
        {!prefersReducedMotion && status === "added" && burstKey > 0 && (
          <motion.span
            key={`burst-${burstKey}`}
            aria-hidden="true"
            initial={{ scale: 0.9, opacity: 0.65 }}
            animate={{ scale: 1.75, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.48, ease: CART_EASE_OUT }}
            className="pointer-events-none absolute inset-0 z-10 rounded-[var(--ms-button-radius,9999px)] border-2 border-[var(--ms-accent)]"
          />
        )}
      </AnimatePresence>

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
        animate={
          !prefersReducedMotion && status === "added"
            ? { scale: [1, 1.14, 0.96, 1] }
            : { scale: 1 }
        }
        transition={{ duration: 0.32, ease: CART_EASE }}
        aria-label={`Add ${productTitle} to Cart`}
        data-testid="quick-cart-button"
        data-status={status}
        data-expanded={isExpanded ? "true" : "false"}
        className={`group/qcart absolute right-0 top-0 z-20 h-10 rounded-[var(--ms-button-radius,9999px)] bg-[var(--ms-accent)] text-[var(--ms-accent-fg)] hover:bg-[var(--ms-accent-hover)] inline-flex items-center overflow-hidden cursor-pointer select-none transition-[width,background-color,transform] duration-300 ease-out-expo active:scale-[0.95] motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ms-accent)] focus-visible:ring-offset-2 ${
          status === "idle"
            ? "w-10 hover:w-[134px] focus-visible:w-[134px] justify-start"
            : "w-10 justify-center"
        }`}
      >
        <AnimatePresence mode="wait" initial={false}>
          {status === "loading" ? (
            <motion.span
              key="loading"
              initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.7 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.7 }}
              transition={{ duration: 0.14, ease: CART_EASE_OUT }}
              className="inline-flex h-10 w-10 items-center justify-center"
            >
              <Spinner className="w-4 h-4 animate-spin" />
            </motion.span>
          ) : status === "added" ? (
            <motion.span
              key="added"
              initial={
                prefersReducedMotion
                  ? false
                  : { opacity: 0, scale: 0.55, rotate: -12 }
              }
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.75 }}
              transition={{ duration: 0.18, ease: CART_EASE }}
              className="inline-flex h-10 w-10 items-center justify-center"
            >
              <Check className="w-4 h-4" />
            </motion.span>
          ) : (
            <motion.span
              key="idle"
              initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.85 }}
              transition={{ duration: 0.14, ease: CART_EASE_OUT }}
              className="inline-flex h-10 items-center whitespace-nowrap"
            >
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center transition-transform duration-300 ease-out-expo group-hover/qcart:translate-x-0.5 group-focus-visible/qcart:translate-x-0.5 motion-reduce:transition-none">
                <ShoppingCart className="w-[17px] h-[17px]" />
              </span>
              <span className="pr-3.5 text-xs font-semibold tracking-tight leading-none opacity-0 -translate-x-1.5 transition-[opacity,transform] duration-200 delay-75 ease-out-expo group-hover/qcart:opacity-100 group-hover/qcart:translate-x-0 group-focus-visible/qcart:opacity-100 group-focus-visible/qcart:translate-x-0 motion-reduce:transition-none">
                Add to Cart
              </span>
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
