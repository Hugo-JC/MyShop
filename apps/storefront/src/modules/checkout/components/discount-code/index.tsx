"use client"

import { applyPromotions } from "@lib/data/cart"
import { CART_EASE_OUT } from "@lib/util/cart-events"
import { convertToLocale } from "@lib/util/money"
import { Spinner } from "@medusajs/icons"
import { HttpTypes } from "@medusajs/types"
import { Badge, Heading, Input, Label, Text } from "@modules/common/components/ui"
import Trash from "@modules/common/icons/trash"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import React from "react"
import { toast } from "sonner"
import ErrorMessage from "../error-message"
import { SubmitButton } from "../submit-button"

type DiscountCodeProps = {
  cart: HttpTypes.StoreCart
}

const DiscountCode: React.FC<DiscountCodeProps> = ({ cart }) => {
  const prefersReducedMotion = useReducedMotion()
  const [isOpen, setIsOpen] = React.useState(false)
  const [errorMessage, setErrorMessage] = React.useState("")
  const [removingCode, setRemovingCode] = React.useState<string | null>(null)

  const { promotions = [] } = cart

  const removePromotionCode = async (code: string) => {
    if (removingCode) return
    setRemovingCode(code)

    const validPromotions = promotions.filter(
      (promotion) => promotion.code !== code
    )

    try {
      await applyPromotions(
        validPromotions
          .filter((p) => p.code !== undefined)
          .map((p) => p.code!)
      )
      toast.success(`Código ${code} removido`)
    } catch {
      toast.error("Não foi possível remover o código promocional")
    } finally {
      setRemovingCode(null)
    }
  }

  const addPromotionCode = async (formData: FormData) => {
    setErrorMessage("")

    const code = formData.get("code")
    if (!code) {
      return
    }
    const normalizedCode = code.toString().trim()
    if (!normalizedCode) {
      return
    }

    const input = document.getElementById("promotion-input") as HTMLInputElement
    const codes = promotions
      .filter((p) => p.code !== undefined)
      .map((p) => p.code!)
    codes.push(normalizedCode)

    try {
      await applyPromotions(codes)
      toast.success(`Código ${normalizedCode} aplicado`)
      if (input) {
        input.value = ""
      }
    } catch (e) {
      setErrorMessage(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <div className="w-full bg-white flex flex-col">
      <div className="txt-medium">
        <form action={(a) => addPromotionCode(a)} className="w-full mb-5">
          <Label className="flex gap-x-1 my-2 items-center">
            <button
              onClick={() => setIsOpen(!isOpen)}
              type="button"
              aria-expanded={isOpen}
              className="txt-medium text-ui-fg-interactive hover:text-ui-fg-interactive-hover transition-colors active:scale-[0.98]"
              data-testid="add-discount-button"
            >
              Add Promotion Code(s)
            </button>
          </Label>

          <AnimatePresence initial={false}>
            {isOpen && (
              <motion.div
                key="discount-form"
                initial={
                  prefersReducedMotion ? false : { opacity: 0, y: -6, scale: 0.99 }
                }
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={
                  prefersReducedMotion
                    ? undefined
                    : { opacity: 0, y: -6, scale: 0.99 }
                }
                transition={{ duration: 0.18, ease: CART_EASE_OUT }}
              >
                <div className="flex w-full gap-x-2">
                  <Input
                    className="size-full"
                    id="promotion-input"
                    name="code"
                    type="text"
                    autoFocus={false}
                    data-testid="discount-input"
                  />
                  <SubmitButton
                    variant="secondary"
                    data-testid="discount-apply-button"
                  >
                    Apply
                  </SubmitButton>
                </div>

                <ErrorMessage
                  error={errorMessage}
                  data-testid="discount-error-message"
                />
              </motion.div>
            )}
          </AnimatePresence>
        </form>

        <AnimatePresence initial={false}>
          {promotions.length > 0 && (
            <motion.div
              key="promotions-list"
              initial={prefersReducedMotion ? false : { opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: CART_EASE_OUT }}
              className="w-full flex items-center"
            >
              <div className="flex flex-col w-full">
                <Heading className="txt-medium mb-2">
                  Promotion(s) applied:
                </Heading>

                <AnimatePresence initial={false}>
                  {promotions.map((promotion) => {
                    const isRemoving = removingCode === promotion.code
                    return (
                      <motion.div
                        layout="position"
                        key={promotion.id}
                        initial={
                          prefersReducedMotion
                            ? false
                            : { opacity: 0, x: -8, scale: 0.98 }
                        }
                        animate={{
                          opacity: isRemoving ? 0.45 : 1,
                          x: isRemoving && !prefersReducedMotion ? -6 : 0,
                          scale: 1,
                        }}
                        exit={
                          prefersReducedMotion
                            ? { opacity: 0 }
                            : {
                                opacity: 0,
                                x: 18,
                                scale: 0.96,
                                transition: { duration: 0.18, ease: "easeIn" },
                              }
                        }
                        transition={{ duration: 0.2, ease: CART_EASE_OUT }}
                        className="flex items-center justify-between w-full max-w-full mb-2"
                        data-testid="discount-row"
                      >
                        <Text className="flex gap-x-1 items-baseline txt-small-plus w-4/5 pr-1">
                          <span className="truncate" data-testid="discount-code">
                            <Badge
                              color={promotion.is_automatic ? "green" : "grey"}
                            >
                              {promotion.code}
                            </Badge>{" "}
                            (
                            {promotion.application_method?.value !== undefined &&
                              promotion.application_method.currency_code !==
                                undefined && (
                                <>
                                  {promotion.application_method.type ===
                                  "percentage"
                                    ? `${promotion.application_method.value}%`
                                    : convertToLocale({
                                        amount: +promotion.application_method.value,
                                        currency_code:
                                          promotion.application_method
                                            .currency_code,
                                      })}
                                </>
                              )}
                            )
                          </span>
                        </Text>
                        {!promotion.is_automatic && (
                          <button
                            type="button"
                            disabled={!!removingCode}
                            className="flex items-center justify-center p-1 -m-1 rounded-md text-ui-fg-subtle hover:text-red-600 transition-colors active:scale-[0.92] disabled:opacity-50 disabled:cursor-wait"
                            onClick={() => {
                              if (!promotion.code) {
                                return
                              }
                              removePromotionCode(promotion.code)
                            }}
                            data-testid="remove-discount-button"
                          >
                            <AnimatePresence mode="wait" initial={false}>
                              {isRemoving ? (
                                <motion.span
                                  key="spin"
                                  initial={
                                    prefersReducedMotion
                                      ? false
                                      : { opacity: 0, scale: 0.7 }
                                  }
                                  animate={{ opacity: 1, scale: 1 }}
                                  exit={
                                    prefersReducedMotion
                                      ? undefined
                                      : { opacity: 0, scale: 0.7 }
                                  }
                                  transition={{ duration: 0.14 }}
                                >
                                  <Spinner className="w-3.5 h-3.5 animate-spin" />
                                </motion.span>
                              ) : (
                                <motion.span
                                  key="trash"
                                  initial={
                                    prefersReducedMotion
                                      ? false
                                      : { opacity: 0, scale: 0.8 }
                                  }
                                  animate={{ opacity: 1, scale: 1 }}
                                  exit={
                                    prefersReducedMotion
                                      ? undefined
                                      : { opacity: 0, scale: 0.8 }
                                  }
                                  transition={{ duration: 0.14 }}
                                >
                                  <Trash size={14} />
                                </motion.span>
                              )}
                            </AnimatePresence>
                            <span className="sr-only">
                              Remove discount code from order
                            </span>
                          </button>
                        )}
                      </motion.div>
                    )
                  })}
                </AnimatePresence>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

export default DiscountCode
