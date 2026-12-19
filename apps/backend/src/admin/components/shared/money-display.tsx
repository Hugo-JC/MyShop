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
        "font-mono tabular-nums whitespace-nowrap",
        strikethrough && "line-through text-[#8A8A8A]",
        className
      )}
    >
      {formatAoa(amount, currency)}
    </span>
  )
}
