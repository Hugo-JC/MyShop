import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

export function ResourceCard({
  title,
  description,
  headerAction,
  footer,
  children,
  className,
  contentClassName,
  noPadding = false,
}: {
  title?: ReactNode
  description?: string
  headerAction?: ReactNode
  footer?: ReactNode
  children: ReactNode
  className?: string
  contentClassName?: string
  noPadding?: boolean
}) {
  return (
    <section
      className={cn(
        "rounded-xl border border-border-base bg-surface shadow-[0_1px_2px_rgba(0,0,0,0.04)]",
        className
      )}
    >
      {title || headerAction ? (
        <div className="flex items-start justify-between gap-3 border-b border-border-subtle px-4 py-3">
          <div className="min-w-0">
            {typeof title === "string" ? (
              <h2 className="text-[14px] font-semibold text-fg-base leading-snug">
                {title}
              </h2>
            ) : (
              title
            )}
            {description ? (
              <p className="mt-0.5 text-[12px] text-fg-subtle">{description}</p>
            ) : null}
          </div>
          {headerAction ? (
            <div className="shrink-0">{headerAction}</div>
          ) : null}
        </div>
      ) : null}

      <div className={cn(!noPadding && "p-4", contentClassName)}>{children}</div>

      {footer ? (
        <div className="border-t border-border-subtle bg-surface-subtle/50 px-4 py-2.5 text-[12px] text-fg-subtle rounded-b-xl">
          {footer}
        </div>
      ) : null}
    </section>
  )
}
