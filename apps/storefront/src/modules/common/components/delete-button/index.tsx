"use client"

import { deleteLineItem } from "@lib/data/cart"
import { CART_EASE_OUT, notifyCartUpdated } from "@lib/util/cart-events"
import { Spinner, Trash } from "@medusajs/icons"
import { clx } from "@modules/common/components/ui"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { toast } from "sonner"

type DeleteButtonProps = {
  id: string
  children?: React.ReactNode
  className?: string
  itemTitle?: string
  quantity?: number
  onDeleteStart?: () => void
  onDeleteSuccess?: () => void
  onDeleteError?: () => void
  "data-testid"?: string
  "aria-label"?: string
}

const DeleteButton = ({
  id,
  children,
  className,
  itemTitle,
  quantity,
  onDeleteStart,
  onDeleteSuccess,
  onDeleteError,
  "data-testid": dataTestId,
  "aria-label": ariaLabel,
}: DeleteButtonProps) => {
  const prefersReducedMotion = useReducedMotion()
  const [isDeleting, setIsDeleting] = useState(false)
  const router = useRouter()

  const handleDelete = async (lineId: string) => {
    if (isDeleting) return
    setIsDeleting(true)
    onDeleteStart?.()

    await deleteLineItem(lineId)
      .then((cart) => {
        const safeQty =
          typeof quantity === "number" && quantity > 0 ? quantity : 1
        notifyCartUpdated({
          cart: cart ?? undefined,
          action: "remove",
          delta: -safeQty,
          lineId,
          itemTitle,
        })
        onDeleteSuccess?.()
        toast.success(
          itemTitle
            ? `${itemTitle} removido do carrinho`
            : "Item removido do carrinho"
        )
        router.refresh()
      })
      .catch(() => {
        setIsDeleting(false)
        onDeleteError?.()
        toast.error("Não foi possível remover o item")
      })
  }

  return (
    <div
      className={clx(
        "flex items-center justify-between text-small-regular",
        className
      )}
    >
      <button
        type="button"
        disabled={isDeleting}
        aria-label={
          ariaLabel ||
          (itemTitle ? `Remover ${itemTitle} do carrinho` : "Remover item")
        }
        aria-busy={isDeleting}
        data-testid={dataTestId}
        className="group/del inline-flex items-center gap-x-1.5 text-ui-fg-subtle hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ms-accent)] rounded-md px-1 py-0.5 -mx-1 transition-colors duration-150 cursor-pointer disabled:opacity-60 disabled:cursor-wait active:scale-[0.96]"
        onClick={() => handleDelete(id)}
      >
        <span className="relative inline-flex h-4 w-4 items-center justify-center">
          <AnimatePresence mode="wait" initial={false}>
            {isDeleting ? (
              <motion.span
                key="spinner"
                initial={
                  prefersReducedMotion ? false : { opacity: 0, scale: 0.7 }
                }
                animate={{ opacity: 1, scale: 1 }}
                exit={
                  prefersReducedMotion ? undefined : { opacity: 0, scale: 0.7 }
                }
                transition={{ duration: 0.14, ease: CART_EASE_OUT }}
                className="inline-flex items-center justify-center"
              >
                <Spinner className="h-3.5 w-3.5 animate-spin" />
              </motion.span>
            ) : (
              <motion.span
                key="trash"
                initial={
                  prefersReducedMotion ? false : { opacity: 0, scale: 0.75 }
                }
                animate={{ opacity: 1, scale: 1 }}
                exit={
                  prefersReducedMotion ? undefined : { opacity: 0, scale: 0.75 }
                }
                transition={{ duration: 0.14, ease: CART_EASE_OUT }}
                className="inline-flex items-center justify-center transition-transform duration-150 group-hover/del:-rotate-6"
              >
                <Trash className="h-3.5 w-3.5" />
              </motion.span>
            )}
          </AnimatePresence>
        </span>
        {children && <span>{children}</span>}
      </button>
    </div>
  )
}

export default DeleteButton
