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
        "rounded-[12px] border border-[#E3E3E3] bg-[#FFFFFF] text-[#303030] shadow-[0_1px_2px_rgba(0,0,0,0.04)]",
        className
      )}
    >
      {(title || description || action) && (
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EBEBEB] px-5 py-3.5">
          <div className="min-w-0">
            {title && (
              <h2 className="text-[14px] font-semibold tracking-[-0.01em] text-[#303030]">
                {title}
              </h2>
            )}
            {description && (
              <p className="mt-0.5 text-[12.5px] text-[#616161]">
                {description}
              </p>
            )}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </header>
      )}

      <div className={cn(noPadding ? "" : "p-5")}>{children}</div>

      {footer && (
        <footer className="border-t border-[#EBEBEB] bg-[#FAFAFA] px-5 py-3 rounded-b-[12px]">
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
        <h3 className="text-[13px] font-semibold text-[#303030]">{title}</h3>
        {description && (
          <p className="mt-0.5 text-[12px] text-[#616161]">{description}</p>
        )}
      </div>
      <div className="flex flex-col gap-3">{children}</div>
    </div>
  )
}
