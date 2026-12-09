import { ArrowUpRightMini } from "@medusajs/icons"
import { Text } from "@modules/common/components/ui"
import LocalizedClientLink from "../localized-client-link"

type InteractiveLinkProps = {
  href: string
  children?: React.ReactNode
  onClick?: () => void
}

const InteractiveLink = ({
  href,
  children,
  onClick,
  ...props
}: InteractiveLinkProps) => {
  return (
    <LocalizedClientLink
      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-surface)] px-3.5 py-1 text-xs font-medium text-[var(--ms-fg-primary)] hover:border-[var(--ms-accent)] hover:text-[var(--ms-accent)] transition-colors group"
      href={href}
      onClick={onClick}
      {...props}
    >
      <Text className="text-xs font-medium text-current">{children}</Text>
      <ArrowUpRightMini
        className="text-current group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ease-in-out duration-150"
        color="currentColor"
      />
    </LocalizedClientLink>
  )
}

export default InteractiveLink
