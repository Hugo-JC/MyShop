import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { ShoppingBag } from "lucide-react"

const LoginBrandWidget = () => {
  return (
    <div className="mb-4 flex flex-col items-center gap-2 text-center">
      <div className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-[#008060] text-white shadow-md">
        <ShoppingBag className="h-5 w-5" />
      </div>
      <div className="space-y-0.5">
        <p className="text-[13px] font-semibold tracking-tight text-white">
          MyShop Admin
        </p>
        <p className="text-[12px] text-[#B5B5B5]">
          Operação comercial unificada em Kwanza (AOA)
        </p>
      </div>
    </div>
  )
}

export const config = defineWidgetConfig({
  zone: "login.before",
})

export default LoginBrandWidget
