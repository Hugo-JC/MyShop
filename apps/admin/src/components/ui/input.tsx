import * as React from "react"
import { cn } from "@/lib/utils"

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  prefixSlot?: React.ReactNode
  suffixSlot?: React.ReactNode
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type = "text", prefixSlot, suffixSlot, ...props }, ref) => {
    if (prefixSlot || suffixSlot) {
      return (
        <div
          className={cn(
            "flex h-8 w-full items-center rounded-lg border border-border-base bg-surface px-2.5 text-[13px] text-fg-base shadow-[inset_0_1px_1px_rgba(0,0,0,0.03)] transition-colors focus-within:border-interactive focus-within:ring-2 focus-within:ring-interactive/20",
            props.disabled && "bg-surface-subtle opacity-60",
            className
          )}
        >
          {prefixSlot ? (
            <span className="mr-1.5 flex items-center text-[12px] text-fg-muted select-none">
              {prefixSlot}
            </span>
          ) : null}
          <input
            type={type}
            ref={ref}
            className="h-full w-full bg-transparent text-[13px] text-fg-base placeholder:text-fg-muted focus:outline-none disabled:cursor-not-allowed"
            {...props}
          />
          {suffixSlot ? (
            <span className="ml-1.5 flex items-center text-[12px] text-fg-muted select-none">
              {suffixSlot}
            </span>
          ) : null}
        </div>
      )
    }

    return (
      <input
        type={type}
        ref={ref}
        className={cn(
          "flex h-8 w-full rounded-lg border border-border-base bg-surface px-2.5 py-1.5 text-[13px] text-fg-base shadow-[inset_0_1px_1px_rgba(0,0,0,0.03)] transition-colors placeholder:text-fg-muted focus:border-interactive focus:outline-none focus:ring-2 focus:ring-interactive/20 disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:opacity-60",
          className
        )}
        {...props}
      />
    )
  }
)
Input.displayName = "Input"
