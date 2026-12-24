"use client"

import { useModalDialog } from "@modules/theme-studio/lib/use-modal-dialog"
import { AlertCircle } from "lucide-react"

type LeaveConfirmDialogProps = {
  isSaving: boolean
  onKeepEditing: () => void
  onDiscard: () => void
  onSaveAndLeave: () => void
}

export default function LeaveConfirmDialog({
  isSaving,
  onKeepEditing,
  onDiscard,
  onSaveAndLeave,
}: LeaveConfirmDialogProps) {
  const dialogRef = useModalDialog<HTMLDivElement>(onKeepEditing, {
    dismissible: !isSaving,
  })

  return (
    <div
      className="fixed inset-0 z-[340] flex items-center justify-center bg-black/[0.45] p-4 backdrop-blur-[3px]"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isSaving) {
          onKeepEditing()
        }
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="leave-confirm-title"
        aria-describedby="leave-confirm-desc"
        className="w-full max-w-[430px] rounded-[24px] border border-white/50 bg-white p-5 shadow-[0_32px_90px_-24px_rgba(15,23,42,0.55)] outline-none sm:p-6"
      >
        <span
          aria-hidden="true"
          className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FFF7ED] text-[#C2410C]"
        >
          <AlertCircle className="h-5 w-5" />
        </span>
        <h2
          id="leave-confirm-title"
          className="mt-3 text-[16px] font-semibold tracking-[-0.025em] text-[#18181B]"
        >
          Guardar antes de sair?
        </h2>
        <p
          id="leave-confirm-desc"
          className="mt-1.5 text-[12px] leading-relaxed text-[#71717A]"
        >
          Tem alterações que ainda não foram publicadas. Pode guardá-las agora,
          continuar a editar ou sair sem guardar.
        </p>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={isSaving}
            onClick={onKeepEditing}
            className="h-9 rounded-xl px-3.5 text-[11.5px] font-semibold text-[#52525B] transition-colors hover:bg-[#F4F4F5] disabled:opacity-50"
          >
            Continuar a editar
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={onDiscard}
            className="h-9 rounded-xl border border-[#E4E4E8] px-3.5 text-[11.5px] font-semibold text-[#3F3F46] transition-colors hover:bg-[#FAFAFB] disabled:opacity-50"
          >
            Sair sem guardar
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={onSaveAndLeave}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-[#18181B] px-4 text-[11.5px] font-semibold text-white transition-colors hover:bg-[#2A2A2E] disabled:opacity-50"
          >
            {isSaving && (
              <span className="h-3 w-3 animate-spin rounded-full border-[1.5px] border-white/[0.35] border-t-white" />
            )}
            Guardar e sair
          </button>
        </div>
      </div>
    </div>
  )
}
