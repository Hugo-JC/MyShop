import * as React from "react"
import { ArrowLeft } from "lucide-react"
import { Link } from "react-router-dom"
import { cn } from "../../lib/utils"
import { Button } from "../ui/button"

export interface PageHeaderProps {
  title: string
  subtitle?: string
  icon?: React.ReactNode
  backTo?: string
  breadcrumbs?: Array<{ label: string; to?: string }>
  badge?: React.ReactNode
  secondaryActions?: React.ReactNode
  primaryAction?: React.ReactNode
  dirty?: boolean
  saving?: boolean
  onSave?: () => void
  onDiscard?: () => void
  className?: string
}

export const PageHeader = ({
  title,
  subtitle,
  icon,
  backTo,
  breadcrumbs,
  badge,
  secondaryActions,
  primaryAction,
  dirty = false,
  saving = false,
  onSave,
  onDiscard,
  className,
}: PageHeaderProps) => {
  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {dirty && onSave && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[var(--myshop-brand-border)] bg-[var(--myshop-surface-selected)] px-4 py-2.5 text-[var(--fg-base)]">
          <span className="text-[13px] font-medium">
            Alterações por guardar
          </span>
          <div className="flex items-center gap-2">
            {onDiscard && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={onDiscard}
                disabled={saving}
              >
                Descartar
              </Button>
            )}
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={onSave}
              loading={saving}
            >
              {saving ? "A guardar..." : "Guardar"}
            </Button>
          </div>
        </div>
      )}

      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav
          aria-label="Navegação estrutural"
          className="flex items-center gap-1.5 text-[12px] text-[var(--fg-subtle)]"
        >
          {breadcrumbs.map((crumb, idx) => (
            <React.Fragment key={crumb.label}>
              {idx > 0 && <span className="text-[var(--fg-muted)]">/</span>}
              {crumb.to ? (
                <Link
                  to={crumb.to}
                  className="hover:text-[var(--fg-base)] hover:underline"
                >
                  {crumb.label}
                </Link>
              ) : (
                <span className="font-medium text-[var(--fg-base)]">
                  {crumb.label}
                </span>
              )}
            </React.Fragment>
          ))}
        </nav>
      )}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {backTo && (
            <Button
              asChild
              variant="secondary"
              size="icon"
              className="h-8 w-8 rounded-[8px] shrink-0"
              aria-label="Voltar"
            >
              <Link to={backTo}>
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </Button>
          )}
          {icon && !backTo && (
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border border-[var(--border-base)] bg-[var(--bg-base)] text-[var(--fg-subtle)]">
              {icon}
            </span>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-[24px] leading-8 font-semibold tracking-[-0.02em] text-[var(--fg-base)]">
                {title}
              </h1>
              {badge}
            </div>
            {subtitle && (
              <p className="mt-0.5 text-[14px] text-[var(--fg-subtle)]">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        {(secondaryActions || primaryAction) && (
          <div className="flex flex-wrap items-center gap-2">
            {secondaryActions}
            {primaryAction}
          </div>
        )}
      </div>
    </div>
  )
}
