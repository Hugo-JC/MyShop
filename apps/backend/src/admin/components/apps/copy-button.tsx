import { useEffect, useRef, useState } from "react"
import { Check, Copy } from "../icons"

async function writeClipboard(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value)
      return true
    }
  } catch {
    // Falls through to the legacy path when clipboard access is denied.
  }
  try {
    const area = document.createElement("textarea")
    area.value = value
    area.setAttribute("readonly", "")
    area.style.position = "fixed"
    area.style.opacity = "0"
    document.body.appendChild(area)
    area.select()
    const ok = document.execCommand("copy")
    area.remove()
    return ok
  } catch {
    return false
  }
}

type CopyButtonProps = {
  value: string
  label: string
  variant?: "solid" | "ghost"
  copiedLabel?: string
  className?: string
}

export default function CopyButton({
  value,
  label,
  variant = "solid",
  copiedLabel = "Copiado",
  className = "",
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false)
  const timeout = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (timeout.current) window.clearTimeout(timeout.current)
    }
  }, [])

  const handleCopy = async () => {
    const ok = await writeClipboard(value)
    if (!ok) return
    setCopied(true)
    if (timeout.current) window.clearTimeout(timeout.current)
    timeout.current = window.setTimeout(() => setCopied(false), 1800)
  }

  const base =
    variant === "ghost"
      ? "inline-flex h-7 shrink-0 items-center gap-1 rounded-lg px-2 text-[12px] font-medium text-[var(--fg-subtle)] transition-colors hover:bg-[var(--bg-subtle-hover)] hover:text-[var(--fg-base)]"
      : "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[10px] bg-[var(--bg-base)] px-3 text-[12px] font-semibold text-[var(--fg-base)] shadow-[var(--elevation-card-rest)] transition-colors hover:bg-[var(--bg-base-hover)]"

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={label}
      className={`${base} cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-interactive)] ${className}`}
    >
      {copied ? (
        <Check className="h-3.5 w-3.5 text-[var(--tag-green-text)]" strokeWidth={2.4} />
      ) : (
        <Copy className="h-3.5 w-3.5" strokeWidth={2} />
      )}
      <span
        aria-live="polite"
        className={variant === "ghost" && !copied ? "sr-only" : ""}
      >
        {copied ? copiedLabel : "Copiar"}
      </span>
    </button>
  )
}
