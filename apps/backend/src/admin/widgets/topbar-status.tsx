import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { toast } from "@medusajs/ui"
import { useEffect, useState } from "react"
import { RotateCcw } from "../components/icons"
import { OrderAlertIndicator } from "../components/orders/order-alert-indicator"
import {
  isSandboxFallbackActive,
  resetSandboxData,
  subscribeSandboxMode,
} from "../lib/sandbox-store"

const TopbarStatusWidget = () => {
  const [sandboxActive, setSandboxActive] = useState<boolean>(() =>
    isSandboxFallbackActive()
  )

  useEffect(() => {
    setSandboxActive(isSandboxFallbackActive())
    return subscribeSandboxMode(setSandboxActive)
  }, [])

  const handleReset = () => {
    resetSandboxData()
    toast.success("Dados Sandbox locais repostos com sucesso.")
    window.location.reload()
  }

  return (
    <div className="flex items-center gap-2">
      <OrderAlertIndicator />

      {sandboxActive ? (
        <div className="inline-flex items-center gap-1.5 rounded-[9px] bg-[var(--tag-orange-bg)] px-2.5 py-1 text-[12px] font-medium text-[var(--tag-orange-text)]">
          <span>Modo Sandbox Offline</span>
          <button
            type="button"
            onClick={handleReset}
            title="Repor dados de demonstração"
            aria-label="Repor dados Sandbox locais"
            className="inline-flex items-center gap-1 rounded-[7px] bg-current/10 px-2 py-0.5 text-[11px] font-semibold hover:bg-current/20 cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            Repor
          </button>
        </div>
      ) : null}
    </div>
  )
}

export const config = defineWidgetConfig({
  zone: "topbar",
})

export default TopbarStatusWidget
