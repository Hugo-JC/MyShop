import * as React from "react"
import { cn } from "@/lib/utils"

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      "flex min-h-[88px] w-full rounded-lg border border-border-base bg-surface px-2.5 py-2 text-[13px] text-fg-base shadow-[inset_0_1px_1px_rgba(0,0,0,0.03)] transition-colors placeholder:text-fg-muted focus:border-interactive focus:outline-none focus:ring-2 focus:ring-interactive/20 disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:opacity-60",
      className
    )}
    {...props}
  />
))
Textarea.displayName = "Textarea"
