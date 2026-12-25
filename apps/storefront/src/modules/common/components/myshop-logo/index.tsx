import { clx } from "@modules/common/components/ui"
import type { CSSProperties } from "react"

type MyShopLogoProps = {
  storeName?: string
  logoUrl?: string | null
  inverted?: boolean
  size?: "sm" | "md"
  className?: string
  nameStyle?: CSSProperties
}

export default function MyShopLogo({
  storeName = "MyShop",
  logoUrl,
  inverted = false,
  size = "md",
  className,
  nameStyle,
}: MyShopLogoProps) {
  const isDefaultMyShop = storeName.trim().toLowerCase() === "myshop"

  if (logoUrl) {
    return (
      <span className={clx("inline-flex items-center gap-3 min-w-0", className)}>
        <img
          src={logoUrl}
          alt={storeName}
          referrerPolicy="no-referrer"
          className={clx(
            "w-auto object-contain shrink-0",
            size === "sm" ? "h-7" : "h-8"
          )}
        />
        <span
          className={clx(
            "font-semibold tracking-[-0.025em] truncate",
            size === "sm" ? "text-[17px]" : "text-[18px] sm:text-[22px]",
            inverted ? "text-white" : "text-[var(--ms-fg-primary)]"
          )}
          style={nameStyle}
        >
          {storeName}
        </span>
      </span>
    )
  }

  return (
    <span
      className={clx(
        "inline-flex items-center min-w-0 select-none",
        size === "sm" ? "gap-2.5" : "gap-2 sm:gap-3",
        className
      )}
    >
      {/* Monograma organico MyShop: sacola arredondada (rx=9) com dobra M suave */}
      <svg
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={clx(
          "shrink-0 transition-transform duration-200 ease-out-expo group-hover:scale-[1.03]",
          size === "sm" ? "h-8 w-8" : "h-8 w-8 sm:h-9 sm:w-9"
        )}
      >
        <rect
          x="1"
          y="6"
          width="34"
          height="29"
          rx="9"
          style={{
            fill: inverted ? "#FFFFFF" : "var(--ms-fg-primary, #09090B)",
          }}
        />
        <path
          d="M12.5 8V6C12.5 3.51472 14.5147 1.5 17 1.5H19C21.4853 1.5 23.5 3.51472 23.5 6V8"
          style={{
            stroke: inverted ? "#FFFFFF" : "var(--ms-fg-primary, #09090B)",
          }}
          strokeWidth="2.3"
          strokeLinecap="round"
        />
        <path
          d="M10.5 25.5V15L18 21.5L25.5 15V25.5"
          style={{
            stroke: inverted ? "#09090B" : "var(--ms-bg-surface, #FFFFFF)",
          }}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      <span
        className={clx(
          "font-semibold tracking-[-0.025em] leading-none truncate",
          size === "sm" ? "text-[17px]" : "text-[18px] sm:text-[22px]",
          inverted ? "text-white" : "text-[var(--ms-fg-primary)]"
        )}
        style={nameStyle}
      >
        {isDefaultMyShop ? "MyShop" : storeName}
      </span>
    </span>
  )
}
