import * as React from "react"
import { Tabs as TabsPrimitive } from "radix-ui"
import { cn } from "../../lib/utils"

export const Tabs = TabsPrimitive.Root

export const TabsList = React.forwardRef<
  React.ComponentRef<typeof TabsPrimitive.List>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.List
    ref={ref}
    className={cn(
      "inline-flex items-center gap-1 rounded-[8px] bg-transparent p-0.5 text-[var(--fg-subtle)]",
      className
    )}
    {...props}
  />
))
TabsList.displayName = "TabsList"

export const TabsTrigger = React.forwardRef<
  React.ComponentRef<typeof TabsPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Trigger
    ref={ref}
    className={cn(
      "inline-flex items-center justify-center whitespace-nowrap rounded-[8px] px-3 py-1.5 text-[13px] font-medium transition-colors duration-150 hover:bg-[var(--bg-subtle-hover)] hover:text-[var(--fg-base)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-interactive)]/35 data-[state=active]:bg-[var(--myshop-surface-selected)] data-[state=active]:font-medium data-[state=active]:text-[var(--fg-interactive)] cursor-pointer",
      className
    )}
    {...props}
  />
))
TabsTrigger.displayName = "TabsTrigger"

export const TabsContent = React.forwardRef<
  React.ComponentRef<typeof TabsPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Content
    ref={ref}
    className={cn("mt-3 outline-none", className)}
    {...props}
  />
))
TabsContent.displayName = "TabsContent"
