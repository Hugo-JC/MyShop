"use client"

import { transferCart } from "@lib/data/customer"
import { ExclamationCircleSolid } from "@medusajs/icons"
import { StoreCart, StoreCustomer } from "@medusajs/types"
import { Button } from "@modules/common/components/ui"
import { useRouter } from "next/navigation"
import { useState } from "react"

function CartMismatchBanner(props: {
  customer: StoreCustomer
  cart: StoreCart
}) {
  const { customer, cart } = props
  const router = useRouter()
  const [isPending, setIsPending] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const [errorText, setErrorText] = useState<string | null>(null)
  const [actionText, setActionText] = useState("Tentar transferir novamente")

  if (!customer || !!cart.customer_id || dismissed) {
    return null
  }

  const handleSubmit = async () => {
    if (isPending) return
    setIsPending(true)
    setErrorText(null)
    setActionText("A transferir...")

    try {
      const result = await transferCart()
      if (result.ok) {
        setDismissed(true)
        router.refresh()
        return
      }
      setErrorText(
        result.error || "Não foi possível transferir o carrinho."
      )
      setActionText("Tentar transferir novamente")
    } catch {
      setErrorText("Não foi possível transferir o carrinho.")
      setActionText("Tentar transferir novamente")
    } finally {
      setIsPending(false)
    }
  }

  return (
    <div className="flex items-center justify-center small:p-4 p-2 text-center bg-orange-300 small:gap-2 gap-1 text-sm mt-2 text-orange-800">
      <div className="flex flex-col small:flex-row small:gap-2 gap-1 items-center">
        <span className="flex items-center gap-1">
          <ExclamationCircleSolid className="inline" />
          {errorText || "Não foi possível associar o carrinho à sua conta"}
        </span>

        <span>·</span>

        <Button
          variant="transparent"
          className="hover:bg-transparent active:bg-transparent focus:bg-transparent disabled:text-orange-500 text-orange-950 p-0 bg-transparent underline"
          size="medium"
          disabled={isPending}
          onClick={handleSubmit}
        >
          {actionText}
        </Button>
      </div>
    </div>
  )
}

export default CartMismatchBanner
