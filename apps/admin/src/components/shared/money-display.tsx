import { cn, formatMoney } from "@/lib/utils"

export function MoneyDisplay({
  amount,
  currencyCode = "aoa",
  className,
}: {
  amount: number | null | undefined
  currencyCode?: string
  className?: string
}) {
  return (
    <span className={cn("tabular-nums whitespace-nowrap", className)}>
      {formatMoney(amount, currencyCode)}
    </span>
  )
}
