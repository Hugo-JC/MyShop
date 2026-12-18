import { cn } from "@/lib/utils"

export type StatusTone = "success" | "warning" | "danger" | "neutral" | "info"

const TONE_CLASSES: Record<StatusTone, string> = {
  success: "bg-status-success-bg text-status-success-fg",
  warning: "bg-status-warning-bg text-status-warning-fg",
  danger: "bg-status-danger-bg text-status-danger-fg",
  neutral: "bg-status-neutral-bg text-status-neutral-fg",
  info: "bg-status-info-bg text-status-info-fg",
}

const KNOWN_STATUS: Record<string, { label: string; tone: StatusTone }> = {
  published: { label: "Ativo", tone: "success" },
  active: { label: "Ativo", tone: "success" },
  completed: { label: "Concluído", tone: "success" },
  captured: { label: "Pago", tone: "success" },
  paid: { label: "Pago", tone: "success" },
  delivered: { label: "Entregue", tone: "success" },
  fulfilled: { label: "Preparado", tone: "success" },
  shipped: { label: "Enviado", tone: "info" },
  open: { label: "Aberto", tone: "info" },
  awaiting: { label: "Pagamento pendente", tone: "warning" },
  pending: { label: "Pendente", tone: "warning" },
  not_paid: { label: "Não pago", tone: "warning" },
  not_fulfilled: { label: "Por enviar", tone: "warning" },
  partially_refunded: { label: "Reembolso parcial", tone: "warning" },
  draft: { label: "Rascunho", tone: "neutral" },
  inactive: { label: "Inativo", tone: "neutral" },
  archived: { label: "Arquivado", tone: "neutral" },
  proposed: { label: "Proposto", tone: "info" },
  suspended: { label: "Suspensa", tone: "danger" },
  canceled: { label: "Cancelado", tone: "danger" },
  rejected: { label: "Rejeitado", tone: "danger" },
  refunded: { label: "Reembolsado", tone: "neutral" },
}

export function StatusBadge({
  status,
  label,
  tone,
  className,
}: {
  status?: string
  label?: string
  tone?: StatusTone
  className?: string
}) {
  const mapped = status ? KNOWN_STATUS[status.toLowerCase()] : undefined
  const resolvedLabel = label ?? mapped?.label ?? status ?? "—"
  const resolvedTone = tone ?? mapped?.tone ?? "neutral"

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium leading-4 whitespace-nowrap",
        TONE_CLASSES[resolvedTone],
        className
      )}
    >
      {resolvedLabel}
    </span>
  )
}
