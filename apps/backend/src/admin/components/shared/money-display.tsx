import { cn, formatAoa } from "../../lib/utils"

export interface MoneyDisplayProps {
  amount: number
  currency?: string
  className?: string
  strikethrough?: boolean
}

export const MoneyDisplay = ({
  amount,
  currency = "AOA",
  className,
  strikethrough = false,
}: MoneyDisplayProps) => {
  return (
    <span
      className={cn(
        "tabular-nums whitespace-nowrap",
        strikethrough && "line-through text-[var(--fg-muted)]",
        className
      )}
    >
      {formatAoa(amount, currency)}
    </span>
  )
}
