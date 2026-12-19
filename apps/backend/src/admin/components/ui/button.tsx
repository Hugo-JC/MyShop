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
    "bg-[var(--button-inverted)] text-[var(--button-inverted-fg)] hover:bg-[var(--button-inverted-hover)] active:bg-[var(--button-inverted-pressed)] border border-transparent shadow-[var(--buttons-inverted)]",
  secondary:
    "bg-[var(--button-neutral)] text-[var(--fg-base)] border border-transparent shadow-[var(--buttons-neutral)] hover:bg-[var(--button-neutral-hover)] active:bg-[var(--button-neutral-pressed)]",
  // Tonal grey (reference: "Adicionar", "Visitar a Theme Store", "Importar")
  outline:
    "bg-[var(--myshop-surface-tonal)] text-[var(--fg-base)] border border-transparent hover:bg-[var(--myshop-surface-tonal-hover)] active:bg-[var(--bg-subtle-pressed)]",
  ghost:
    "bg-transparent text-[var(--fg-subtle)] hover:bg-[var(--bg-subtle-hover)] hover:text-[var(--fg-base)] border border-transparent",
  destructive:
    "bg-[var(--myshop-danger-solid)] text-white hover:opacity-92 active:opacity-85 border border-transparent",
  link: "bg-transparent text-[var(--fg-interactive)] hover:text-[var(--fg-interactive-hover)] hover:underline border border-transparent px-0 h-auto",
}

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-[12.5px] rounded-[9px] gap-1.5",
  md: "h-9 px-3.5 text-[13px] rounded-[10px] gap-1.5",
  lg: "h-10 px-4 text-[14px] rounded-[11px] gap-2",
  icon: "h-8 w-8 rounded-[9px] p-0 justify-center",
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
          "inline-flex items-center justify-center whitespace-nowrap font-sans font-[550] tracking-[-0.005em] transition-[background-color,box-shadow,color] duration-150 duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-interactive)]/40 disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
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
