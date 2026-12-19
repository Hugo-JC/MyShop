import * as React from "react"
import { cn } from "../../lib/utils"

export type StatusTone = "green" | "orange" | "red" | "blue" | "neutral"

const SUBTLE_TONE_CLASSES: Record<StatusTone, string> = {
  green: "bg-[var(--tag-green-bg)] text-[var(--tag-green-text)]",
  orange: "bg-[var(--tag-orange-bg)] text-[var(--tag-orange-text)]",
  red: "bg-[var(--tag-red-bg)] text-[var(--tag-red-text)]",
  blue: "bg-[var(--tag-blue-bg)] text-[var(--tag-blue-text)]",
  neutral: "bg-[var(--tag-neutral-bg)] text-[var(--tag-neutral-text)]",
}

const SOLID_TONE_CLASSES: Record<StatusTone, string> = {
  green: "bg-[var(--myshop-success-solid)] text-white",
  orange: "bg-[var(--myshop-attention-solid)] text-[#251a00]",
  red: "bg-[var(--myshop-danger-solid)] text-white",
  blue: "bg-[var(--myshop-info-strong)] text-[var(--myshop-info)]",
  neutral: "bg-[var(--button-inverted)] text-[var(--button-inverted-fg)]",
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
  variant?: "subtle" | "solid"
  children: React.ReactNode
  dot?: boolean
  className?: string
}

export const StatusBadge = ({
  tone = "neutral",
  variant = "subtle",
  children,
  dot = false,
  className,
}: StatusBadgeProps) => {
  const toneClasses =
    variant === "solid" ? SOLID_TONE_CLASSES[tone] : SUBTLE_TONE_CLASSES[tone]

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-[8px] px-2 py-0.5 text-[12px] font-[550] leading-[18px] whitespace-nowrap",
        toneClasses,
        className
      )}
    >
      {dot && (
        <span
          className={cn(
            "h-1.5 w-1.5 rounded-full shrink-0",
            variant === "solid" ? "bg-current opacity-85" : DOT_CLASSES[tone]
          )}
          aria-hidden="true"
        />
      )}
      <span>{children}</span>
    </span>
  )
}
