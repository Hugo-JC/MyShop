import * as React from "react"
import { Slot } from "radix-ui"
import { cn } from "../../lib/utils"

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "destructive"
  | "link"

export type ButtonSize = "sm" | "md" | "lg" | "icon"

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-[#1A1A1A] text-white hover:bg-[#303030] active:bg-[#404040] shadow-[0_1px_0_rgba(255,255,255,0.14)_inset,0_1px_2px_rgba(0,0,0,0.28)] border border-transparent",
  secondary:
    "bg-[#FFFFFF] text-[#303030] border border-[#D4D4D4] hover:bg-[#F7F7F7] active:bg-[#EBEBEB] shadow-[0_1px_2px_rgba(0,0,0,0.05)]",
  outline:
    "bg-transparent text-[#303030] border border-[#E3E3E3] hover:bg-[#F7F7F7] active:bg-[#EBEBEB]",
  ghost:
    "bg-transparent text-[#616161] hover:bg-[#EBEBEB]/70 hover:text-[#303030] border border-transparent",
  destructive:
    "bg-[#C5280C] text-white hover:bg-[#A32009] active:bg-[#8E1F0B] border border-transparent shadow-xs",
  link: "bg-transparent text-[#005BD3] hover:underline border border-transparent px-0 h-auto",
}

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "h-7 px-2.5 text-[12px] rounded-[8px] gap-1.5",
  md: "h-8 px-3 text-[13px] rounded-[8px] gap-1.5",
  lg: "h-9 px-4 text-[13px] rounded-[8px] gap-2",
  icon: "h-8 w-8 rounded-[8px] p-0 justify-center",
}

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  asChild?: boolean
  loading?: boolean
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "secondary",
      size = "md",
      asChild = false,
      loading = false,
      disabled,
      children,
      ...props
    },
    ref
  ) => {
    const Comp = asChild ? Slot.Root : "button"
    return (
      <Comp
        ref={ref}
        disabled={disabled || loading}
        className={cn(
          "inline-flex items-center justify-center whitespace-nowrap font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#005BD3]/40 disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
          VARIANT_CLASSES[variant],
          SIZE_CLASSES[size],
          className
        )}
        {...props}
      >
        {loading ? (
          <>
            <span
              className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
              aria-hidden="true"
            />
            {children}
          </>
        ) : (
          children
        )}
      </Comp>
    )
  }
)

Button.displayName = "Button"
