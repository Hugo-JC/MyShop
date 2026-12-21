import type { ReactNode } from "react"
import { AlertCircle, AlertTriangle } from "../icons"
import {
  LOW_STOCK_THRESHOLD,
  getStockLevel,
  type LowStockSummary,
} from "../../lib/inventory-alerts"
import { cn } from "../../lib/utils"
import { Button } from "../ui/button"
import { StatusBadge } from "./status-badge"

export interface StockAlertBadgeProps {
  quantity: number
  threshold?: number
  className?: string
}

export const StockAlertBadge = ({
  quantity,
  threshold = LOW_STOCK_THRESHOLD,
  className,
}: StockAlertBadgeProps) => {
  const level = getStockLevel(quantity, threshold)
  if (level === "in_stock") {
    return null
  }

  const isOut = level === "out_of_stock"

  return (
    <StatusBadge
      tone={isOut ? "red" : "orange"}
      className={cn("font-medium", className)}
    >
      <span className="inline-flex items-center gap-1">
        {isOut ? (
          <AlertCircle className="h-3 w-3 shrink-0" />
        ) : (
          <AlertTriangle className="h-3 w-3 shrink-0" />
        )}
        <span>{isOut ? "Esgotado" : "Estoque baixo"}</span>
      </span>
    </StatusBadge>
  )
}

export interface LowStockAlertBannerProps {
  summary: LowStockSummary
  threshold?: number
  isFiltered?: boolean
  onToggleFilter?: () => void
  actionSlot?: ReactNode
  showPreviewList?: boolean
  className?: string
}

export const LowStockAlertBanner = ({
  summary,
  threshold = LOW_STOCK_THRESHOLD,
  isFiltered = false,
  onToggleFilter,
  actionSlot,
  showPreviewList = false,
  className,
}: LowStockAlertBannerProps) => {
  if (summary.totalAlerts === 0) {
    return null
  }

  const hasOutOfStock = summary.outOfStockItems.length > 0
  const outCount = summary.outOfStockItems.length
  const lowCount = summary.lowStockItems.length

  const detailParts: string[] = []
  if (outCount > 0) {
    detailParts.push(
      outCount === 1
        ? "1 item esgotado (0 un.)"
        : `${outCount} itens esgotados (0 un.)`
    )
  }
  if (lowCount > 0) {
    detailParts.push(
      lowCount === 1
        ? `1 item com menos de ${threshold} unidades`
        : `${lowCount} itens com menos de ${threshold} unidades`
    )
  }

  const previewItems = showPreviewList ? summary.alertItems.slice(0, 4) : []
  const remainingCount = summary.alertItems.length - previewItems.length

  return (
    <div
      role="alert"
      aria-live="polite"
      className={cn(
        "flex flex-col gap-3 rounded-[14px] border px-4 py-3.5",
        hasOutOfStock
          ? "border-[var(--myshop-danger-solid)]/30 bg-[var(--myshop-danger-subtle)]"
          : "border-[var(--myshop-attention-solid)]/40 bg-[var(--myshop-attention-subtle)]",
        className
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span
            className={cn(
              "mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px]",
              hasOutOfStock
                ? "bg-[var(--myshop-danger-solid)] text-white"
                : "bg-[var(--myshop-attention-solid)] text-[#251a00]"
            )}
            aria-hidden="true"
          >
            {hasOutOfStock ? (
              <AlertCircle className="h-4 w-4" />
            ) : (
              <AlertTriangle className="h-4 w-4" />
            )}
          </span>

          <div className="flex flex-col gap-0.5">
            <p
              className={cn(
                "text-[13.5px] font-semibold leading-5",
                hasOutOfStock
                  ? "text-[var(--myshop-danger)]"
                  : "text-[var(--myshop-attention)]"
              )}
            >
              {summary.totalAlerts === 1
                ? "Alerta de estoque baixo: 1 produto precisa de reposição"
                : `Alerta de estoque baixo: ${summary.totalAlerts} produtos precisam de reposição`}
            </p>
            <p
              className={cn(
                "text-[12.5px] leading-[18px] opacity-90",
                hasOutOfStock
                  ? "text-[var(--myshop-danger)]"
                  : "text-[var(--myshop-attention)]"
              )}
            >
              {detailParts.join(" · ")}. Reponha as unidades para evitar ruturas de venda.
            </p>
          </div>
        </div>

        {(onToggleFilter || actionSlot) && (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {onToggleFilter && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={onToggleFilter}
              >
                {isFiltered ? "Mostrar todos" : "Ver apenas alertas"}
              </Button>
            )}
            {actionSlot}
          </div>
        )}
      </div>

      {previewItems.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-current/10 pt-2.5">
          {previewItems.map((item) => {
            const isOut = item.available <= 0
            return (
              <span
                key={item.id}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-[8px] px-2 py-1 text-[12px] font-medium tabular-nums",
                  isOut
                    ? "bg-[var(--bg-base)]/80 text-[var(--myshop-danger)]"
                    : "bg-[var(--bg-base)]/80 text-[var(--myshop-attention)]"
                )}
              >
                <span className="max-w-[180px] truncate">{item.product_title}</span>
                <span className="font-mono text-[11px] opacity-80">
                  {item.sku}
                </span>
                <span className="font-mono font-semibold">
                  {Math.max(0, item.available)} un.
                </span>
              </span>
            )
          })}
          {remainingCount > 0 && (
            <span
              className={cn(
                "text-[12px] font-medium px-1",
                hasOutOfStock
                  ? "text-[var(--myshop-danger)]"
                  : "text-[var(--myshop-attention)]"
              )}
            >
              +{remainingCount} outro(s)
            </span>
          )}
        </div>
      )}
    </div>
  )
}
