import { HttpTypes } from "@medusajs/types"

export const CART_UPDATED_EVENT = "mystore:cart-updated"

export type CartUpdatedDetail = {
  cart?: HttpTypes.StoreCart | null
  delta?: number
}

/** Lets client-loaded cart UI refresh immediately after a mutation. */
export const notifyCartUpdated = (detail?: CartUpdatedDetail) => {
  if (typeof window === "undefined") return
  window.dispatchEvent(new CustomEvent<CartUpdatedDetail>(CART_UPDATED_EVENT, { detail }))
}
