import type { ReactNode } from "react"
import { Link } from "react-router-dom"
import { ArrowLeft } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export type PageHeaderProps = {
  title: string
  subtitle?: string
  icon?: ReactNode
  badge?: ReactNode
  backHref?: string
  backLabel?: string
  actions?: ReactNode
  primaryAction?: {
    label: string
    onClick?: () => void
    href?: string
    icon?: ReactNode
    disabled?: boolean
    loading?: boolean
  }
  isDirty?: boolean
  onSave?: () => void
  onDiscard?: () => void
  saving?: boolean
  className?: string
}

export function PageHeader({
  title,
  subtitle,
  icon,
  badge,
  backHref,
  backLabel,
  actions,
  primaryAction,
  isDirty,
  onSave,
  onDiscard,
  saving,
  className,
}: PageHeaderProps) {
  return (
    <>
      {isDirty && onSave ? (
        <div className="sticky top-0 z-30 -mx-4 mb-4 flex items-center justify-between gap-3 border-b border-[#2A2A2A] bg-rail-bg px-4 py-2.5 text-white shadow-sm sm:-mx-6 sm:px-6">
          <span className="text-[13px] font-medium">
            Alterações não guardadas
          </span>
          <div className="flex items-center gap-2">
            {onDiscard ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={onDiscard}
                disabled={saving}
                className="text-rail-fg hover:bg-rail-surface hover:text-white"
              >
                Descartar
              </Button>
            ) : null}
            <Button
              type="button"
              size="sm"
              onClick={onSave}
              disabled={saving}
              className="bg-white text-rail-bg hover:bg-white/90 font-semibold"
            >
              {saving ? "A guardar..." : "Guardar"}
            </Button>
          </div>
        </div>
      ) : null}

      <div
        className={cn(
          "mb-5 flex flex-wrap items-center justify-between gap-3",
          className
        )}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          {backHref ? (
            <Link
              to={backHref}
              aria-label={backLabel || "Voltar"}
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-border-base bg-surface text-fg-subtle hover:bg-surface-subtle hover:text-fg-base transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
            </Link>
          ) : icon ? (
            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-surface border border-border-base text-fg-base">
              {icon}
            </span>
          ) : null}

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-[18px] font-semibold tracking-[-0.015em] text-fg-base">
                {title}
              </h1>
              {badge}
            </div>
            {subtitle ? (
              <p className="mt-0.5 text-[12px] text-fg-subtle">{subtitle}</p>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {actions}
          {primaryAction ? (
            primaryAction.href ? (
              <Button variant="primary" asChild>
                <Link to={primaryAction.href}>
                  {primaryAction.icon}
                  {primaryAction.label}
                </Link>
              </Button>
            ) : (
              <Button
                type="button"
                variant="primary"
                onClick={primaryAction.onClick}
                disabled={primaryAction.disabled || primaryAction.loading}
              >
                {primaryAction.icon}
                {primaryAction.loading ? "A guardar..." : primaryAction.label}
              </Button>
            )
          ) : null}
        </div>
      </div>
    </>
  )
}
