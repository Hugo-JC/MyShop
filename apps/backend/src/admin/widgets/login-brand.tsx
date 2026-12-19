import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { ShoppingBag } from "lucide-react"

const LoginBrandWidget = () => {
  return (
    <div className="mb-4 flex flex-col items-center gap-2 text-center">
      <div className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-[var(--button-inverted)] text-white">
        <ShoppingBag className="h-5 w-5" />
      </div>
      <div className="space-y-0.5">
        <p className="text-[14px] font-semibold tracking-tight text-[var(--fg-base)]">
          MyShop Admin
        </p>
        <p className="text-[12.5px] text-[var(--fg-subtle)]">
          Gestão comercial unificada em Kwanza (AOA)
        </p>
      </div>
    </div>
  )
}

export const config = defineWidgetConfig({
  zone: "login.before",
})

export default LoginBrandWidget
