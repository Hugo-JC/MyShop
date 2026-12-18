import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-interactive/40 disabled:pointer-events-none disabled:opacity-50 cursor-pointer select-none",
  {
    variants: {
      variant: {
        primary:
          "bg-action-primary text-white hover:bg-action-primary-hover shadow-[0_1px_0_0_rgba(0,0,0,0.12)]",
        secondary:
          "bg-surface text-fg-base border border-border-base hover:bg-surface-subtle shadow-[0_1px_0_0_rgba(0,0,0,0.04)]",
        ghost:
          "text-fg-subtle hover:text-fg-base hover:bg-surface-hover",
        danger:
          "bg-[#C70A24] text-white hover:bg-[#A6081E] shadow-[0_1px_0_0_rgba(0,0,0,0.12)]",
        outlineDanger:
          "bg-surface text-[#B5260B] border border-[#F5C2B8] hover:bg-[#FEE8E7]",
        link: "text-interactive underline-offset-4 hover:underline h-auto p-0 font-normal",
      },
      size: {
        sm: "h-7 px-2.5 text-[12px]",
        md: "h-8 px-3",
        lg: "h-9 px-4 text-[14px]",
        icon: "h-8 w-8 p-0",
      },
    },
    defaultVariants: {
      variant: "secondary",
      size: "md",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        ref={ref}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"
