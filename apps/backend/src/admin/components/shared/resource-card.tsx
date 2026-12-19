import * as React from "react"
import { cn } from "../../lib/utils"

export interface ResourceCardProps {
  title?: string
  description?: string
  action?: React.ReactNode
  footer?: React.ReactNode
  noPadding?: boolean
  children: React.ReactNode
  className?: string
}

export const ResourceCard = ({
  title,
  description,
  action,
  footer,
  noPadding = false,
  children,
  className,
}: ResourceCardProps) => {
  return (
    <section
      className={cn(
        "rounded-[14px] bg-[var(--bg-base)] text-[var(--fg-base)] shadow-[var(--elevation-card-rest)]",
        className
      )}
    >
      {(title || description || action) && (
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-base)] px-5 py-4">
          <div className="min-w-0">
            {title && (
              <h2 className="font-display text-[14px] font-medium tracking-[-0.01em] text-[var(--myshop-text-strong)]">
                {title}
              </h2>
            )}
            {description && (
              <p className="mt-0.5 text-[13px] text-[var(--fg-subtle)]">
                {description}
              </p>
            )}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </header>
      )}

      <div className={cn(noPadding ? "" : "p-5")}>{children}</div>

      {footer && (
        <footer className="border-t border-[var(--border-base)] bg-[var(--myshop-surface-subtle)] px-5 py-3 rounded-b-[14px]">
          {footer}
        </footer>
      )}
    </section>
  )
}

export interface FormSectionProps {
  title: string
  description?: string
  children: React.ReactNode
  className?: string
}

export const FormSection = ({
  title,
  description,
  children,
  className,
}: FormSectionProps) => {
  return (
    <div className={cn("flex flex-col gap-3 py-4 first:pt-0 last:pb-0", className)}>
      <div>
        <h3 className="font-display text-[14px] font-medium text-[var(--myshop-text-strong)]">{title}</h3>
        {description && (
          <p className="mt-0.5 text-[12px] text-[var(--fg-subtle)]">{description}</p>
        )}
      </div>
      <div className="flex flex-col gap-3">{children}</div>
    </div>
  )
}
