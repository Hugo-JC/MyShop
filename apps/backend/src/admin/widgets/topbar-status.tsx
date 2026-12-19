import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { toast } from "@medusajs/ui"
import { RotateCcw, Store } from "lucide-react"
import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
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
      <Link
        to="/myshop-hub"
        className="hidden sm:inline-flex items-center gap-1.5 rounded-[7px] border border-[#E3E3E3] bg-[#F7F7F7] px-2.5 py-1 text-[12px] font-medium text-[#303030] hover:bg-[#EBEBEB] transition-colors"
      >
        <Store className="h-3.5 w-3.5 text-[#616161]" />
        <span>MyShop · AOA</span>
      </Link>

      {sandboxActive && (
        <div className="inline-flex items-center gap-1.5 rounded-[7px] border border-[#F0CC6E] bg-[#FFE5A0] px-2.5 py-1 text-[11.5px] font-medium text-[#594300]">
          <span>Modo Sandbox Offline</span>
          <button
            type="button"
            onClick={handleReset}
            title="Repor dados de demonstração"
            className="inline-flex items-center gap-1 rounded-[5px] bg-[#594300]/10 px-1.5 py-0.5 text-[11px] font-semibold hover:bg-[#594300]/20 cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            Repor
          </button>
        </div>
      )}
    </div>
  )
}

export const config = defineWidgetConfig({
  zone: "topbar",
})

export default TopbarStatusWidget
