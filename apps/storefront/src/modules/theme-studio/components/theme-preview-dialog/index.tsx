"use client"

import StorefrontPreview from "@modules/theme-studio/components/storefront-preview"
import type {
  StudioCatalog,
  StudioThemeItem,
} from "@modules/theme-studio/lib/types"
import { useModalDialog } from "@modules/theme-studio/lib/use-modal-dialog"
import { ArrowUpRight, Check, Sparkles, X } from "lucide-react"

type ThemePreviewDialogProps = {
  item: StudioThemeItem
  catalog?: StudioCatalog | null
  isActive: boolean
  isApplying: boolean
  onClose: () => void
  onApply: () => void
  onEdit: () => void
}

export default function ThemePreviewDialog({
  item,
  catalog = null,
  isActive,
  isApplying,
  onClose,
  onApply,
  onEdit,
}: ThemePreviewDialogProps) {
  const dialogRef = useModalDialog<HTMLDivElement>(onClose)

  return (
    <div
      className="fixed inset-0 z-[280] flex items-center justify-center bg-black/[0.45] p-3 backdrop-blur-[3px] sm:p-6"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="theme-preview-title"
        aria-describedby="theme-preview-desc"
        className="flex max-h-[92vh] w-full max-w-[1040px] flex-col overflow-hidden rounded-[24px] border border-white/50 bg-white shadow-[0_36px_100px_-28px_rgba(15,23,42,0.55)] outline-none"
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#ECECEF] px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="theme-preview-title"
                className="text-[17px] font-semibold tracking-[-0.025em] text-[#18181B]"
              >
                {item.name}
              </h2>
              <span className="rounded-full bg-[#F1F1F3] px-2.5 py-0.5 text-[10px] font-semibold text-[#52525B]">
                da MyShop
              </span>
              {isActive && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F6EE] px-2.5 py-0.5 text-[10px] font-semibold text-[#166534]">
                  <Check className="h-2.5 w-2.5" strokeWidth={3} />
                  Em uso
                </span>
              )}
            </div>
            <p
              id="theme-preview-desc"
              className="mt-1.5 max-w-2xl text-[12px] leading-relaxed text-[#71717A]"
            >
              {item.description}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {isActive ? (
              <button
                type="button"
                onClick={onEdit}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#18181B] px-4 text-[12px] font-semibold text-white transition-colors hover:bg-[#2A2A2E]"
              >
                Personalizar
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="button"
                disabled={isApplying}
                onClick={onApply}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#18181B] px-4 text-[12px] font-semibold text-white transition-colors hover:bg-[#2A2A2E] disabled:opacity-60"
              >
                {isApplying ? (
                  <span className="h-3 w-3 animate-spin rounded-full border-[1.5px] border-white/[0.35] border-t-white" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                Usar este tema
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar pré-visualização"
              className="flex h-9 w-9 items-center justify-center rounded-full text-[#52525B] transition-colors hover:bg-[#F4F4F5]"
            >
              <X className="h-[18px] w-[18px]" />
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto bg-[#F1F1F3] p-3 sm:p-5">
          <div className="overflow-hidden rounded-[18px] border border-[#E3E3E7] bg-white shadow-[0_12px_34px_-18px_rgba(15,23,42,0.3)]">
            <StorefrontPreview
              settings={item.default_settings}
              catalog={catalog}
              viewport="desktop"
            />
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-[#ECECEF] px-5 py-3.5 sm:px-6">
          {item.highlights.map((highlight) => (
            <span
              key={highlight}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#F6F6F7] px-3 py-1.5 text-[11px] font-medium text-[#52525B]"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#2F6BFF]" />
              {highlight}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}
