"use client"

import { addToCart } from "@lib/data/cart"
import { getProductPrice } from "@lib/util/get-product-price"
import { isVariantInStock } from "@lib/util/inventory"
import { HttpTypes } from "@medusajs/types"
import { Button, clx } from "@modules/common/components/ui"
import Divider from "@modules/common/components/divider"
import { useSearchParams } from "next/navigation"
import React, { useEffect, useMemo, useState } from "react"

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
  const searchParams = useSearchParams()
  const preselectedVariantId = searchParams.get("v_id")

  const [options, setOptions] = useState<Record<string, string | undefined>>({})
  const [isAdding, setIsAdding] = useState(false)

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

  const handleAddToCart = async () => {
    if (!selectedVariant?.id) return
    setIsAdding(true)
    try {
      await addToCart({
        variantId: selectedVariant.id,
        quantity: 1,
        countryCode,
      })
    } finally {
      setIsAdding(false)
    }
  }

  return (
    <div className="flex flex-col gap-y-2">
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
                      <button
                        type="button"
                        key={v.id || v.value}
                        onClick={() => setOptionValue(option.id, v.value)}
                        className={clx(
                          "border text-xs font-medium h-10 rounded-[var(--ms-radius)] px-3 flex-1 min-w-[60px] transition-colors",
                          {
                            "border-[var(--ms-accent)] bg-[var(--ms-accent-soft)] text-[var(--ms-fg-primary)]":
                              active,
                            "border-[var(--ms-border-subtle)] bg-[var(--ms-bg-surface)] text-[var(--ms-fg-muted)] hover:border-[var(--ms-fg-muted)]":
                              !active,
                          }
                        )}
                        disabled={!!disabled}
                        data-testid="option-button"
                      >
                        {v.value}
                      </button>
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
          <span
            className={clx("text-xl-semi tabular-nums", {
              "text-[var(--ms-accent)]": selectedPrice.price_type === "sale",
            })}
            data-testid="product-price"
          >
            {!selectedVariant && "From "}
            {selectedPrice.calculated_price}
          </span>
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

      <Button
        onClick={handleAddToCart}
        disabled={!inStock || !selectedVariant || !!disabled || isAdding}
        variant="primary"
        className="w-full h-11 rounded-[var(--ms-radius)] bg-[var(--ms-accent)] hover:bg-[var(--ms-accent-hover)] text-[var(--ms-accent-fg)] border-0 font-semibold"
        isLoading={isAdding}
        data-testid="add-product-button"
      >
        {!selectedVariant
          ? "Select variant"
          : !inStock
            ? "Out of stock"
            : "Add to cart"}
      </Button>
    </div>
  )
}
