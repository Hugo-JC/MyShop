"use client"

import { addToCart } from "@lib/data/cart"
import { Check, Loader2, ShoppingCartPlus } from "lucide-react"
import { useParams } from "next/navigation"
import { useState } from "react"

type QuickCartButtonProps = {
  variantId?: string
  productTitle: string
}

export default function QuickCartButton({
  variantId,
  productTitle,
}: QuickCartButtonProps) {
  const { countryCode } = useParams<{ countryCode: string }>()
  const [status, setStatus] = useState<"idle" | "loading" | "added">("idle")

  if (!variantId) {
    return null
  }

  const handleQuickAdd = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault()
    e.stopPropagation()
    if (status === "loading") return

    setStatus("loading")
    try {
      await addToCart({
        variantId,
        quantity: 1,
        countryCode: countryCode || "dk",
      })
      setStatus("added")
      window.setTimeout(() => setStatus("idle"), 1600)
    } catch {
      setStatus("idle")
    }
  }

  return (
    <button
      type="button"
      onClick={handleQuickAdd}
      aria-label={`Adicionar ${productTitle} ao carrinho`}
      data-testid="quick-cart-button"
      className={`h-9 w-9 shrink-0 rounded-full inline-flex items-center justify-center transition-all duration-150 active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ms-fg-primary)] ${
        status === "added"
          ? "bg-[var(--ms-accent)] text-[var(--ms-accent-fg)] scale-105"
          : "text-[var(--ms-fg-primary)] hover:bg-[var(--ms-accent)] hover:text-[var(--ms-accent-fg)]"
      }`}
    >
      {status === "loading" ? (
        <Loader2 className="w-[18px] h-[18px] animate-spin" strokeWidth={1.85} />
      ) : status === "added" ? (
        <Check className="w-[18px] h-[18px]" strokeWidth={2.1} />
      ) : (
        <ShoppingCartPlus className="w-[18px] h-[18px]" strokeWidth={1.85} />
      )}
    </button>
  )
}
