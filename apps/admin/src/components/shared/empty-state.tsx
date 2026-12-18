import type { ReactNode } from "react"
import { Link } from "react-router-dom"
import { Button } from "@/components/ui/button"

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  actionHref,
  onAction,
  secondaryAction,
}: {
  icon?: ReactNode
  title: string
  description: string
  actionLabel?: string
  actionHref?: string
  onAction?: () => void
  secondaryAction?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-border-base bg-surface px-6 py-14 text-center shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-border-base bg-surface-subtle text-fg-subtle">
        {icon}
      </div>
      <h3 className="text-[15px] font-semibold text-fg-base">{title}</h3>
      <p className="mt-1.5 max-w-md text-[13px] text-fg-subtle leading-relaxed">
        {description}
      </p>
      {(actionLabel || secondaryAction) && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          {actionLabel && actionHref ? (
            <Button variant="primary" asChild>
              <Link to={actionHref}>{actionLabel}</Link>
            </Button>
          ) : actionLabel && onAction ? (
            <Button type="button" variant="primary" onClick={onAction}>
              {actionLabel}
            </Button>
          ) : null}
          {secondaryAction}
        </div>
      )}
    </div>
  )
}
