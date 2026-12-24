"use client"

import type { AdminMyshopStoreDTO } from "@lib/data/themes"
import { getStorefrontMarketplaceMeta } from "@lib/theme-marketplace"
import { useModalDialog } from "@modules/theme-studio/lib/use-modal-dialog"
import { Clock3, History, RotateCcw, X } from "lucide-react"
import { useMemo, useState } from "react"

type HistoryDialogProps = {
  store: AdminMyshopStoreDTO
  isPending: boolean
  error?: string | null
  onClose: () => void
  onRollback: (publicationId: string) => void
}

function formatDate(value: string) {
  try {
    return new Intl.DateTimeFormat("pt-AO", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(value))
  } catch {
    return value
  }
}

export default function HistoryDialog({
  store,
  isPending,
  error,
  onClose,
  onRollback,
}: HistoryDialogProps) {
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const dialogRef = useModalDialog<HTMLDivElement>(onClose)

  const publications = useMemo(
    () =>
      [...(store.publications ?? [])].sort(
        (a, b) =>
          new Date(b.published_at).getTime() -
          new Date(a.published_at).getTime()
      ),
    [store.publications]
  )

  return (
    <div
      className="fixed inset-0 z-[300] flex items-center justify-center bg-black/[0.45] p-3 backdrop-blur-[3px] sm:p-6"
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
        aria-labelledby="history-dialog-title"
        aria-describedby="history-dialog-desc"
        className="flex max-h-[86vh] w-full max-w-[560px] flex-col overflow-hidden rounded-[24px] border border-white/50 bg-white shadow-[0_36px_100px_-28px_rgba(15,23,42,0.55)] outline-none"
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#ECECEF] px-5 py-4 sm:px-6">
          <div>
            <h2
              id="history-dialog-title"
              className="text-[17px] font-semibold tracking-[-0.025em] text-[#18181B]"
            >
              Histórico de publicações
            </h2>
            <p id="history-dialog-desc" className="mt-0.5 text-[11.5px] text-[#71717A]">
              {store.name} · restaure qualquer versão publicada anteriormente.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar histórico"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#52525B] transition-colors hover:bg-[#F4F4F5]"
          >
            <X className="h-[18px] w-[18px]" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
          {error && (
            <div className="mb-3 rounded-xl bg-[#FEF2F2] px-3.5 py-2.5 text-[11.5px] font-medium text-[#B91C1C]">
              {error}
            </div>
          )}

          {publications.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-[#D8D8DD] px-4 py-10 text-center">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#F3F3F5] text-[#71717A]">
                <History className="h-4 w-4" />
              </span>
              <p className="text-[12.5px] font-semibold text-[#27272A]">
                Ainda não há publicações
              </p>
              <p className="max-w-xs text-[11px] leading-relaxed text-[#8A8A94]">
                Assim que guardar uma alteração no editor, a primeira revisão
                aparece aqui.
              </p>
            </div>
          ) : (
            <div className="relative flex flex-col gap-2.5 before:absolute before:bottom-4 before:left-[19px] before:top-4 before:w-px before:bg-[#E9E9EC]">
              {publications.map((pub, idx) => {
                const confirming = confirmId === pub.id
                const meta = getStorefrontMarketplaceMeta(pub.theme_id)
                return (
                  <div
                    key={pub.id}
                    className="relative flex gap-3 rounded-2xl border border-[#E7E7EA] bg-white p-3.5 pl-3 transition-colors hover:border-[#D4D4D8]"
                  >
                    <span
                      className={`relative z-10 mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-white text-[10px] font-bold ${
                        idx === 0
                          ? "bg-[#18181B] text-white"
                          : "bg-[#F1F1F3] text-[#52525B]"
                      }`}
                    >
                      #{pub.publication_number}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[12.5px] font-semibold text-[#18181B]">
                          {meta.name}
                        </p>
                        {idx === 0 && (
                          <span className="rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[9px] font-semibold text-[#166534]">
                            Mais recente
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10.5px] text-[#8A8A94]">
                        <Clock3 className="h-3 w-3" />
                        {formatDate(pub.published_at)} · por {pub.published_by}
                      </p>

                      {confirming ? (
                        <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-xl bg-[#FFF7ED] px-3 py-2.5">
                          <p className="min-w-0 flex-1 text-[10.5px] leading-relaxed text-[#9A3412]">
                            Restaurar a revisão #{pub.publication_number}? O
                            rascunho atual e a loja pública serão substituídos.
                          </p>
                          <button
                            type="button"
                            onClick={() => setConfirmId(null)}
                            className="h-7 rounded-lg px-2.5 text-[10.5px] font-semibold text-[#52525B] transition-colors hover:bg-white/70"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => {
                              onRollback(pub.id)
                              setConfirmId(null)
                            }}
                            className="inline-flex h-7 items-center gap-1.5 rounded-lg bg-[#18181B] px-2.5 text-[10.5px] font-semibold text-white transition-colors hover:bg-[#2A2A2E] disabled:opacity-50"
                          >
                            {isPending && (
                              <span className="h-2.5 w-2.5 animate-spin rounded-full border-[1.5px] border-white/[0.35] border-t-white" />
                            )}
                            Restaurar
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmId(pub.id)}
                          className="mt-2.5 inline-flex h-7 items-center gap-1.5 rounded-lg border border-[#E4E4E8] px-2.5 text-[10.5px] font-semibold text-[#3F3F46] transition-colors hover:bg-[#F6F6F7]"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Restaurar esta versão
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
