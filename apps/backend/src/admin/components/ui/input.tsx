import * as React from "react"
import { cn } from "../../lib/utils"

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type = "text", ...props }, ref) => (
  <input
    ref={ref}
    type={type}
    className={cn(
      "flex h-9 w-full rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-field)] px-3 py-1.5 text-[13.5px] text-[var(--fg-base)] placeholder:text-[var(--fg-muted)] transition-colors duration-150 focus-visible:border-[var(--border-interactive)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-interactive)]/25 disabled:cursor-not-allowed disabled:bg-[var(--bg-disabled)] disabled:text-[var(--fg-disabled)]",
      className
    )}
    {...props}
  />
))
Input.displayName = "Input"
