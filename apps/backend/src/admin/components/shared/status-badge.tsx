import * as React from "react"
import { cn } from "../../lib/utils"

export type StatusTone = "green" | "orange" | "red" | "blue" | "neutral"

const TONE_CLASSES: Record<StatusTone, string> = {
  green: "bg-[#CDFEE1] text-[#0C5132] border-[#9BEAC0]",
  orange: "bg-[#FFE5A0] text-[#594300] border-[#F0CC6E]",
  red: "bg-[#FEE8E7] text-[#8E1F0B] border-[#F5B9B5]",
  blue: "bg-[#E0F0FF] text-[#004299] border-[#B3D7FF]",
  neutral: "bg-[#EBEBEB] text-[#4A4A4A] border-[#D9D9D9]",
}

const DOT_CLASSES: Record<StatusTone, string> = {
  green: "bg-[#0C5132]",
  orange: "bg-[#7A5C00]",
  red: "bg-[#8E1F0B]",
  blue: "bg-[#005BD3]",
  neutral: "bg-[#616161]",
}

export interface StatusBadgeProps {
  tone?: StatusTone
  children: React.ReactNode
  dot?: boolean
  className?: string
}

export const StatusBadge = ({
  tone = "neutral",
  children,
  dot = true,
  className,
}: StatusBadgeProps) => {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11.5px] font-medium leading-4 whitespace-nowrap",
        TONE_CLASSES[tone],
        className
      )}
    >
      {dot && (
        <span
          className={cn("h-1.5 w-1.5 rounded-full shrink-0", DOT_CLASSES[tone])}
          aria-hidden="true"
        />
      )}
      <span>{children}</span>
    </span>
  )
}
