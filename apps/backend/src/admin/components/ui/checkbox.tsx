import * as React from "react"
import { Checkbox as CheckboxPrimitive } from "radix-ui"
import { Check, Minus } from "lucide-react"
import { cn } from "../../lib/utils"

export const Checkbox = React.forwardRef<
  React.ComponentRef<typeof CheckboxPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root>
>(({ className, checked, ...props }, ref) => (
  <CheckboxPrimitive.Root
    ref={ref}
    checked={checked}
    className={cn(
      "peer flex h-4 w-4 shrink-0 items-center justify-center rounded-[5px] border border-[var(--border-strong)] bg-[var(--bg-field)] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-interactive)]/40 disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:border-[var(--button-inverted)] data-[state=checked]:bg-[var(--button-inverted)] data-[state=checked]:text-[var(--button-inverted-fg)] data-[state=indeterminate]:border-[var(--button-inverted)] data-[state=indeterminate]:bg-[var(--button-inverted)] data-[state=indeterminate]:text-[var(--button-inverted-fg)] cursor-pointer",
      className
    )}
    {...props}
  >
    <CheckboxPrimitive.Indicator className="flex items-center justify-center text-current">
      {checked === "indeterminate" ? (
        <Minus className="h-3 w-3 stroke-[2.5]" />
      ) : (
        <Check className="h-3 w-3 stroke-[2.5]" />
      )}
    </CheckboxPrimitive.Indicator>
  </CheckboxPrimitive.Root>
))
Checkbox.displayName = "Checkbox"
