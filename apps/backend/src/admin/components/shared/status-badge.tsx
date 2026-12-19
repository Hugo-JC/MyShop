import * as React from "react"
import { cn } from "../../lib/utils"

export type StatusTone = "green" | "orange" | "red" | "blue" | "neutral"

const TONE_CLASSES: Record<StatusTone, string> = {
  green:
    "bg-[var(--tag-green-bg)] text-[var(--tag-green-text)] border-[var(--tag-green-border)]",
  orange:
    "bg-[var(--tag-orange-bg)] text-[var(--tag-orange-text)] border-[var(--tag-orange-border)]",
  red:
    "bg-[var(--tag-red-bg)] text-[var(--tag-red-text)] border-[var(--tag-red-border)]",
  blue:
    "bg-[var(--tag-blue-bg)] text-[var(--tag-blue-text)] border-[var(--tag-blue-border)]",
  neutral:
    "bg-[var(--tag-neutral-bg)] text-[var(--tag-neutral-text)] border-[var(--tag-neutral-border)]",
}

const DOT_CLASSES: Record<StatusTone, string> = {
  green: "bg-[var(--tag-green-icon)]",
  orange: "bg-[var(--tag-orange-icon)]",
  red: "bg-[var(--tag-red-icon)]",
  blue: "bg-[var(--tag-blue-icon)]",
  neutral: "bg-[var(--tag-neutral-icon)]",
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
        "inline-flex items-center gap-1.5 rounded-[6px] border px-2 py-0.5 text-[12px] font-medium leading-4 whitespace-nowrap",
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
