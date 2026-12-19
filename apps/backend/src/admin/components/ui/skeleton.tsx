import * as React from "react"
import { cn } from "../../lib/utils"

export const Skeleton = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn("animate-pulse rounded-[6px] bg-[var(--bg-subtle-hover)]", className)}
    {...props}
  />
)
