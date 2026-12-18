import * as React from "react"
import * as DialogPrimitive from "@radix-ui/react-dialog"
import { X } from "lucide-react"
import { cn } from "@/lib/utils"

export const Sheet = DialogPrimitive.Root
export const SheetTrigger = DialogPrimitive.Trigger
export const SheetClose = DialogPrimitive.Close

export const SheetContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & {
    side?: "left" | "right"
    dark?: boolean
  }
>(({ className, side = "left", dark = false, children, ...props }, ref) => (
  <DialogPrimitive.Portal>
    <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/45" />
    <DialogPrimitive.Content
      ref={ref}
      className={cn(
        "fixed inset-y-0 z-50 flex w-72 flex-col shadow-2xl focus:outline-none",
        side === "left" ? "left-0" : "right-0",
        dark
          ? "bg-rail-bg text-rail-fg border-r border-rail-border"
          : "bg-surface text-fg-base border-r border-border-base",
        className
      )}
      {...props}
    >
      {children}
      <DialogPrimitive.Close
        aria-label="Fechar painel"
        className={cn(
          "absolute right-3 top-3 rounded-md p-1.5 cursor-pointer",
          dark
            ? "text-rail-muted hover:bg-rail-surface hover:text-white"
            : "text-fg-subtle hover:bg-surface-hover hover:text-fg-base"
        )}
      >
        <X className="h-4 w-4" strokeWidth={1.75} />
      </DialogPrimitive.Close>
    </DialogPrimitive.Content>
  </DialogPrimitive.Portal>
))
SheetContent.displayName = "SheetContent"
