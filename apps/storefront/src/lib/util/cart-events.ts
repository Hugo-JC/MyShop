import { HttpTypes } from "@medusajs/types"

export const CART_UPDATED_EVENT = "mystore:cart-updated"

export type CartMutationAction = "add" | "remove" | "update"
export type CartFeedbackType = CartMutationAction | "none"

export type CartUpdatedDetail = {
  cart?: HttpTypes.StoreCart | null
  delta?: number
  action?: CartMutationAction
  lineId?: string
  itemTitle?: string
}

/** Shared compositor-friendly easing curves for cart transitions. */
export const CART_EASE = [0.22, 1, 0.36, 1] as const
export const CART_EASE_OUT = [0.16, 1, 0.3, 1] as const

export const countCartItems = (cart?: HttpTypes.StoreCart | null): number =>
  cart?.items?.reduce((acc, item) => acc + item.quantity, 0) || 0

export const computeSafeCartCount = (
  baseCount: number,
  optimisticDelta: number
): number => {
  const safeBase = Number.isFinite(baseCount) ? baseCount : 0
  const safeDelta = Number.isFinite(optimisticDelta) ? optimisticDelta : 0
  return Math.max(0, Math.round(safeBase + safeDelta))
}

export const resolveCartFeedback = ({
  prevTotal,
  nextTotal,
  explicitAction,
}: {
  prevTotal: number
  nextTotal: number
  explicitAction?: CartMutationAction
}): CartFeedbackType => {
  if (nextTotal > prevTotal) {
    return "add"
  }
  if (nextTotal < prevTotal) {
    return "remove"
  }
  if (explicitAction === "update" || explicitAction === "add" || explicitAction === "remove") {
    return explicitAction
  }
  return "none"
}

/** Non-mutating sort: newest line items first. */
export const sortCartItemsNewestFirst = <
  T extends { created_at?: string | null; id?: string }
>(
  items: readonly T[] | undefined | null
): T[] => {
  if (!items || items.length === 0) {
    return []
  }
  return [...items].sort((a, b) => {
    const aTime = a.created_at ?? ""
    const bTime = b.created_at ?? ""
    if (aTime === bTime) {
      return (a.id ?? "").localeCompare(b.id ?? "")
    }
    return aTime > bTime ? -1 : 1
  })
}

export const formatCartCountLabel = (count: number): string => {
  const safeCount = Math.max(0, Math.round(count))
  return `${safeCount} ${safeCount === 1 ? "item" : "itens"}`
}

/** Lets client-loaded cart UI refresh immediately after a mutation. */
export const notifyCartUpdated = (detail?: CartUpdatedDetail) => {
  if (typeof window === "undefined") return
  window.dispatchEvent(
    new CustomEvent<CartUpdatedDetail>(CART_UPDATED_EVENT, { detail })
  )
}
