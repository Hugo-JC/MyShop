"use client"

import { addToCart } from "@lib/data/cart"
import { notifyCartUpdated } from "@lib/util/cart-events"
import { Check, ShoppingCart, Spinner } from "@medusajs/icons"
import { useTenantSlug } from "@lib/tenant-context"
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
  const [status, setStatus] = useState<"idle" | "loading" | "added">("idle")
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
      <button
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
        aria-label={`Add ${productTitle} to Cart`}
        data-testid="quick-cart-button"
        data-status={status}
        data-expanded={isExpanded ? "true" : "false"}
        className={`group/qcart absolute right-0 top-0 z-20 h-10 rounded-[var(--ms-button-radius,9999px)] bg-[var(--ms-accent)] text-[var(--ms-accent-fg)] hover:bg-[var(--ms-accent-hover)] inline-flex items-center overflow-hidden cursor-pointer select-none transition-[width,background-color,transform] duration-300 ease-out-expo active:scale-[0.95] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ms-accent)] focus-visible:ring-offset-2 ${
          status === "idle"
            ? "w-10 hover:w-[134px] focus-visible:w-[134px] justify-start"
            : "w-10 justify-center"
        }`}
      >
        {status === "loading" ? (
          <span className="inline-flex h-10 w-10 items-center justify-center">
            <Spinner className="w-4 h-4 animate-spin" />
          </span>
        ) : status === "added" ? (
          <span className="inline-flex h-10 w-10 items-center justify-center animate-[enter_220ms_ease-out]">
            <Check className="w-4 h-4" />
          </span>
        ) : (
          <span className="inline-flex h-10 items-center whitespace-nowrap">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center transition-transform duration-300 ease-out-expo group-hover/qcart:translate-x-0.5 group-focus-visible/qcart:translate-x-0.5">
              <ShoppingCart className="w-[17px] h-[17px]" />
            </span>
            <span className="pr-3.5 text-xs font-semibold tracking-tight leading-none opacity-0 -translate-x-1.5 transition-[opacity,transform] duration-200 delay-75 ease-out-expo group-hover/qcart:opacity-100 group-hover/qcart:translate-x-0 group-focus-visible/qcart:opacity-100 group-focus-visible/qcart:translate-x-0">
              Add to Cart
            </span>
          </span>
        )}

        <span className="sr-only" aria-live="polite">
          {status === "added" ? `${productTitle} adicionado ao carrinho` : ""}
        </span>
      </button>
    </div>
  )
}
