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
      "flex h-8 w-full rounded-[8px] border border-[#C9C9C9] bg-[#FFFFFF] px-3 py-1 text-[13px] text-[#303030] placeholder:text-[#8A8A8A] transition-colors focus-visible:border-[#005BD3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#005BD3]/20 disabled:cursor-not-allowed disabled:bg-[#F3F3F3] disabled:text-[#8A8A8A]",
      className
    )}
    {...props}
  />
))
Input.displayName = "Input"
