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
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] bg-[#1A1A1A] px-4 py-2.5 text-white shadow-md">
          <span className="text-[13px] font-medium">
            Alterações não guardadas
          </span>
          <div className="flex items-center gap-2">
            {onDiscard && (
              <button
                type="button"
                onClick={onDiscard}
                disabled={saving}
                className="rounded-[7px] bg-white/10 px-3 py-1 text-[12.5px] font-medium text-white hover:bg-white/20 disabled:opacity-50 cursor-pointer"
              >
                Descartar
              </button>
            )}
            <button
              type="button"
              onClick={onSave}
              disabled={saving}
              className="rounded-[7px] bg-white px-3 py-1 text-[12.5px] font-semibold text-[#1A1A1A] hover:bg-[#EBEBEB] disabled:opacity-50 cursor-pointer"
            >
              {saving ? "A guardar..." : "Guardar"}
            </button>
          </div>
        </div>
      )}

      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav aria-label="Navegação estrutural" className="flex items-center gap-1.5 text-[12px] text-[#616161]">
          {breadcrumbs.map((crumb, idx) => (
            <React.Fragment key={crumb.label}>
              {idx > 0 && <span className="text-[#8A8A8A]">/</span>}
              {crumb.to ? (
                <Link to={crumb.to} className="hover:text-[#303030] hover:underline">
                  {crumb.label}
                </Link>
              ) : (
                <span className="text-[#303030] font-medium">{crumb.label}</span>
              )}
            </React.Fragment>
          ))}
        </nav>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {backTo && (
            <Button
              asChild
              variant="secondary"
              size="icon"
              className="h-7 w-7 rounded-full shrink-0"
              aria-label="Voltar"
            >
              <Link to={backTo}>
                <ArrowLeft className="h-3.5 w-3.5" />
              </Link>
            </Button>
          )}
          {icon && !backTo && (
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] border border-[#E3E3E3] bg-[#FFFFFF] text-[#303030]">
              {icon}
            </span>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-[20px] font-semibold tracking-[-0.02em] text-[#303030]">
                {title}
              </h1>
              {badge}
            </div>
            {subtitle && (
              <p className="mt-0.5 text-[13px] text-[#616161]">{subtitle}</p>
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
