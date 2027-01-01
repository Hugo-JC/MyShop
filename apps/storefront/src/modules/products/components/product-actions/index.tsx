"use client"

import { addToCart } from "@lib/data/cart"
import { CART_EASE, CART_EASE_OUT, notifyCartUpdated } from "@lib/util/cart-events"
import { useTenantSlug } from "@lib/tenant-context"
import { getProductPrice } from "@lib/util/get-product-price"
import { isVariantInStock } from "@lib/util/inventory"
import { HttpTypes } from "@medusajs/types"
import Divider from "@modules/common/components/divider"
import { clx } from "@modules/common/components/ui"
import FavoriteButton from "@modules/products/components/favorite-button"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { Check, Loader2, ShoppingBag } from "lucide-react"
import { useRouter, useSearchParams } from "next/navigation"
import { useEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"

type ProductActionsProps = {
  product: HttpTypes.StoreProduct
  region: HttpTypes.StoreRegion
  countryCode: string
  disabled?: boolean
}

const optionsAsKeymap = (
  variantOptions: HttpTypes.StoreProductVariant["options"]
) => {
  return variantOptions?.reduce(
    (acc: Record<string, string>, varopt) => {
      if (varopt.option_id && varopt.value) {
        acc[varopt.option_id] = varopt.value
      }
      return acc
    },
    {}
  )
}

export default function ProductActions({
  product,
  countryCode,
  disabled,
}: ProductActionsProps) {
  const prefersReducedMotion = useReducedMotion()
  const searchParams = useSearchParams()
  const router = useRouter()
  const tenantSlug = useTenantSlug()
  const preselectedVariantId = searchParams.get("v_id")

  const [options, setOptions] = useState<Record<string, string | undefined>>({})
  const [cartStatus, setCartStatus] = useState<"idle" | "adding" | "added">(
    "idle"
  )
  const [burstKey, setBurstKey] = useState(0)
  const resetTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current)
      }
    }
  }, [])

  useEffect(() => {
    if (product.variants?.length === 1) {
      const variantOptions = optionsAsKeymap(product.variants[0].options)
      setOptions(variantOptions ?? {})
      return
    }

    if (preselectedVariantId && product.variants?.length) {
      const match = product.variants.find((v) => v.id === preselectedVariantId)
      if (match) {
        setOptions(optionsAsKeymap(match.options) ?? {})
        return
      }
    }

    if (product.variants?.length && product.options?.length) {
      const firstInStock =
        product.variants.find((v) => isVariantInStock(v)) || product.variants[0]
      setOptions(optionsAsKeymap(firstInStock.options) ?? {})
    }
  }, [product.variants, product.options, preselectedVariantId])

  const selectedVariant = useMemo(() => {
    if (!product.variants || product.variants.length === 0) {
      return undefined
    }
    return product.variants.find((v) => {
      const variantOptions = optionsAsKeymap(v.options)
      return (
        Object.keys(options).length > 0 &&
        Object.entries(options).every(
          ([key, value]) => variantOptions?.[key] === value
        )
      )
    })
  }, [product.variants, options])

  const setOptionValue = (optionId: string, value: string) => {
    setOptions((prev) => ({
      ...prev,
      [optionId]: value,
    }))
  }

  const inStock = useMemo(
    () => isVariantInStock(selectedVariant),
    [selectedVariant]
  )

  const { cheapestPrice, variantPrice } = getProductPrice({
    product,
    variantId: selectedVariant?.id,
  })
  const selectedPrice = selectedVariant ? variantPrice : cheapestPrice

  const isAdding = cartStatus === "adding"
  const isAdded = cartStatus === "added"

  const handleAddToCart = async () => {
    if (!selectedVariant?.id || isAdding) return

    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current)
    }

    setCartStatus("adding")
    try {
      const updatedCart = await addToCart({
        variantId: selectedVariant.id,
        quantity: 1,
        countryCode,
      })
      setCartStatus("added")
      setBurstKey((k) => k + 1)
      notifyCartUpdated({
        cart: updatedCart ?? undefined,
        action: "add",
        delta: 1,
        itemTitle: product.title,
      })
      router.refresh()
      toast.success(`${product.title} adicionado ao carrinho`, {
        action: {
          label: "Ver carrinho",
          onClick: () => router.push(`/${tenantSlug}/${countryCode}/cart`),
        },
      })
      resetTimerRef.current = window.setTimeout(
        () => setCartStatus("idle"),
        1800
      )
    } catch {
      setCartStatus("idle")
      toast.error("Não foi possível adicionar ao carrinho")
    }
  }

  return (
    <div className="flex flex-col gap-y-3">
      <div>
        {(product.variants?.length ?? 0) > 1 && (
          <div className="flex flex-col gap-y-4">
            {(product.options || []).map((option) => (
              <div key={option.id} className="flex flex-col gap-y-3">
                <span className="text-sm">Select {option.title}</span>
                <div
                  className="flex flex-wrap justify-between gap-2"
                  data-testid="product-options"
                >
                  {(option.values ?? []).map((v) => {
                    const active = options[option.id] === v.value
                    return (
                      <motion.button
                        type="button"
                        key={v.id || v.value}
                        onClick={() => setOptionValue(option.id, v.value)}
                        whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                        className={clx(
                          "border text-xs font-medium h-10 rounded-[var(--ms-radius)] px-3 flex-1 min-w-[60px] transition-[border-color,background-color,color] duration-150",
                          {
                            "border-[var(--ms-accent)] bg-[var(--ms-accent-soft)] text-[var(--ms-fg-primary)] shadow-[0_1px_2px_rgba(0,0,0,0.04)]":
                              active,
                            "border-[var(--ms-border-subtle)] bg-[var(--ms-bg-surface)] text-[var(--ms-fg-muted)] hover:border-[var(--ms-fg-muted)]":
                              !active,
                          }
                        )}
                        disabled={!!disabled}
                        data-testid="option-button"
                      >
                        {v.value}
                      </motion.button>
                    )
                  })}
                </div>
              </div>
            ))}
            <Divider />
          </div>
        )}
      </div>

      {selectedPrice && (
        <div className="flex flex-col text-[var(--ms-fg-primary)]">
          <motion.span
            key={`price-${selectedVariant?.id ?? "base"}-${selectedPrice.calculated_price}`}
            initial={
              prefersReducedMotion
                ? false
                : { opacity: 0.45, y: -3, scale: 0.985 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.18, ease: CART_EASE_OUT }}
            className={clx("text-xl-semi tabular-nums inline-block", {
              "text-[var(--ms-accent)]": selectedPrice.price_type === "sale",
            })}
            data-testid="product-price"
          >
            {!selectedVariant && "From "}
            {selectedPrice.calculated_price}
          </motion.span>
          {selectedPrice.price_type === "sale" && (
            <p className="text-[var(--ms-fg-muted)] text-small-regular">
              <span>Original: </span>
              <span className="line-through">
                {selectedPrice.original_price}
              </span>
              <span className="text-[var(--ms-accent)] ml-2">
                -{selectedPrice.percentage_diff}%
              </span>
            </p>
          )}
        </div>
      )}

      <div className="relative">
        <AnimatePresence>
          {!prefersReducedMotion && isAdded && burstKey > 0 && (
            <motion.span
              key={`add-burst-${burstKey}`}
              aria-hidden="true"
              initial={{ scaleX: 1, scaleY: 1, opacity: 0.55 }}
              animate={{ scaleX: 1.045, scaleY: 1.28, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.45, ease: CART_EASE_OUT }}
              className="pointer-events-none absolute inset-0 rounded-[var(--ms-radius)] border-2 border-[var(--ms-accent)]"
            />
          )}
        </AnimatePresence>

        <motion.button
          type="button"
          onClick={handleAddToCart}
          disabled={!inStock || !selectedVariant || !!disabled || isAdding}
          data-testid="add-product-button"
          data-status={cartStatus}
          animate={
            !prefersReducedMotion && isAdded
              ? { scale: [1, 1.02, 0.99, 1] }
              : { scale: 1 }
          }
          transition={{ duration: 0.28, ease: CART_EASE }}
          className={`relative overflow-hidden w-full h-11 rounded-[var(--ms-radius)] px-4 inline-flex items-center justify-center gap-2 font-medium text-sm transition-[background-color,color,opacity,transform] duration-200 ease-smooth active:scale-[0.985] motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ms-fg-primary)] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer select-none ${
            isAdded
              ? "bg-[var(--ms-accent)] text-[var(--ms-accent-fg)] shadow-sm"
              : "bg-[var(--ms-fg-primary)] hover:opacity-90 text-[var(--ms-bg-canvas)]"
          }`}
        >
          <AnimatePresence mode="wait" initial={false}>
            {isAdding ? (
              <motion.span
                key="adding"
                initial={
                  prefersReducedMotion ? false : { opacity: 0, y: 6, scale: 0.97 }
                }
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={
                  prefersReducedMotion
                    ? undefined
                    : { opacity: 0, y: -6, scale: 0.97 }
                }
                transition={{ duration: 0.15, ease: CART_EASE_OUT }}
                className="inline-flex items-center gap-2 whitespace-nowrap"
              >
                <Loader2 className="w-4 h-4 animate-spin" strokeWidth={2} />
                <span>Adicionando...</span>
              </motion.span>
            ) : isAdded ? (
              <motion.span
                key="added"
                initial={
                  prefersReducedMotion ? false : { opacity: 0, y: 8, scale: 0.92 }
                }
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={
                  prefersReducedMotion
                    ? undefined
                    : { opacity: 0, y: -6, scale: 0.96 }
                }
                transition={{ duration: 0.18, ease: CART_EASE }}
                className="inline-flex items-center gap-2 whitespace-nowrap"
              >
                <Check className="w-4 h-4" strokeWidth={2.25} />
                <span>Adicionado ao carrinho</span>
              </motion.span>
            ) : (
              <motion.span
                key="idle"
                initial={
                  prefersReducedMotion ? false : { opacity: 0, y: 6, scale: 0.97 }
                }
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={
                  prefersReducedMotion
                    ? undefined
                    : { opacity: 0, y: -6, scale: 0.97 }
                }
                transition={{ duration: 0.15, ease: CART_EASE_OUT }}
                className="inline-flex items-center gap-2 whitespace-nowrap"
              >
                <ShoppingBag className="w-4 h-4" strokeWidth={1.85} />
                <span>
                  {!selectedVariant
                    ? "Selecione uma opção"
                    : !inStock
                      ? "Sem estoque"
                      : "Adicionar ao carrinho"}
                </span>
              </motion.span>
            )}
          </AnimatePresence>

          <span className="sr-only" aria-live="polite">
            {isAdded ? `${product.title} adicionado ao carrinho` : ""}
          </span>
        </motion.button>
      </div>

      <FavoriteButton
        productId={product.id}
        productTitle={product.title}
        variant="button"
      />
    </div>
  )
}
