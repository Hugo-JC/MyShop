"use client"

import { Check, Copy } from "lucide-react"
import { useEffect, useRef, useState } from "react"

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
}

export default function CopyButton({
  value,
  label,
  variant = "solid",
  copiedLabel = "Copiado",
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
      ? "inline-flex h-7 shrink-0 items-center gap-1 rounded-lg px-2 text-[11.5px] font-medium text-[#52525B] transition-colors hover:bg-[#F4F4F5] hover:text-[#18181B]"
      : "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-white px-3 text-[12px] font-semibold text-[#27272A] shadow-[0_1px_2px_rgba(16,24,40,0.06)] ring-1 ring-[#E4E4E8] transition-colors hover:bg-[#FAFAFB]"

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={label}
      className={`${base} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18181B]`}
    >
      {copied ? (
        <Check className="h-3.5 w-3.5 text-[#1E6B45]" strokeWidth={2.4} />
      ) : (
        <Copy className="h-3.5 w-3.5" strokeWidth={2} />
      )}
      <span aria-live="polite">{copied ? copiedLabel : variant === "ghost" ? "" : "Copiar"}</span>
    </button>
  )
}
