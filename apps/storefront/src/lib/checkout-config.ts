export type CheckoutMode = "whatsapp" | "full"

export function resolveCheckoutMode(raw?: string | null): CheckoutMode {
  const normalized = (raw ?? "").trim().toLowerCase()
  return normalized === "full" ? "full" : "whatsapp"
}

export const CHECKOUT_MODE: CheckoutMode = resolveCheckoutMode(
  process.env.NEXT_PUBLIC_CHECKOUT_MODE
)

export const DEFAULT_WHATSAPP_ORDER_PHONE =
  process.env.NEXT_PUBLIC_WHATSAPP_ORDER_PHONE?.trim() || ""
