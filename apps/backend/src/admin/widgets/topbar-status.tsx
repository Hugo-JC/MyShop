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
        className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[var(--myshop-surface-subtle)] px-3 py-1 text-[12px] font-medium text-[var(--fg-base)] hover:bg-[var(--bg-subtle-hover)] transition-colors duration-150"
      >
        <Store className="h-3.5 w-3.5 text-[var(--fg-subtle)]" />
        <span>MyShop · AOA</span>
      </Link>

      {sandboxActive && (
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--tag-orange-bg)] px-3 py-1 text-[12px] font-medium text-[var(--tag-orange-text)]">
          <span>Modo Sandbox Offline</span>
          <button
            type="button"
            onClick={handleReset}
            title="Repor dados de demonstração"
            aria-label="Repor dados Sandbox locais"
            className="inline-flex items-center gap-1 rounded-full bg-current/10 px-2 py-0.5 text-[11px] font-semibold hover:bg-current/20 cursor-pointer"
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
