import * as React from "react"
import { cn } from "../../lib/utils"
import { Button } from "../ui/button"

export interface EmptyStateProps {
  icon: React.ReactNode
  title: string
  description: string
  actionLabel?: string
  onAction?: () => void
  secondaryAction?: React.ReactNode
  className?: string
}

export const EmptyState = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  secondaryAction,
  className,
}: EmptyStateProps) => {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 px-6 py-12 text-center",
        className
      )}
    >
      <div className="flex h-10 w-10 items-center justify-center rounded-[10px] border border-[var(--border-base)] bg-[var(--myshop-surface-subtle)] text-[var(--fg-subtle)]">
        {icon}
      </div>
      <div className="max-w-sm space-y-1">
        <h3 className="text-[14px] font-semibold text-[var(--fg-base)]">{title}</h3>
        <p className="text-[13px] text-[var(--fg-subtle)]">{description}</p>
      </div>
      {(actionLabel || secondaryAction) && (
        <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
          {actionLabel && onAction && (
            <Button variant="primary" size="md" onClick={onAction}>
              {actionLabel}
            </Button>
          )}
          {secondaryAction}
        </div>
      )}
    </div>
  )
}
