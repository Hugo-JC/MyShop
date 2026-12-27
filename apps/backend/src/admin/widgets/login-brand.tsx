import { defineWidgetConfig } from "@medusajs/admin-sdk"

const LoginBrandWidget = () => {
  return (
    <div className="mb-4 flex flex-col items-center gap-2 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-[13px] bg-[var(--myshop-brand)] text-[var(--myshop-brand-fg)] shadow-[0_6px_18px_rgba(37,92,140,0.32)]">
        <span className="font-display text-[19px] font-bold leading-none tracking-[-0.03em]">
          M
        </span>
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
