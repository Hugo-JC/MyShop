"use client"

import { AlertCircle, Check, Info } from "lucide-react"

export type StudioToastTone = "success" | "error" | "info"

type StudioToastProps = {
  tone: StudioToastTone
  message: string
  className?: string
}

export default function StudioToast({
  tone,
  message,
  className = "",
}: StudioToastProps) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`fixed left-1/2 z-[360] flex max-w-[90vw] -translate-x-1/2 items-center gap-2 rounded-full px-4 py-2 text-[11.5px] font-medium shadow-[0_12px_34px_-12px_rgba(15,23,42,0.45)] ${
        tone === "error" ? "bg-[#B91C1C] text-white" : "bg-[#18181B] text-white"
      } ${className}`}
    >
      {tone === "error" ? (
        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
      ) : tone === "info" ? (
        <Info className="h-3.5 w-3.5 shrink-0" />
      ) : (
        <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={2.6} />
      )}
      <span className="truncate">{message}</span>
    </div>
  )
}
