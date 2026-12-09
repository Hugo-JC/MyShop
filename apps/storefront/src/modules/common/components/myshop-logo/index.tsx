import { clx } from "@modules/common/components/ui"

type MyShopLogoProps = {
  storeName?: string
  logoUrl?: string | null
  inverted?: boolean
  size?: "sm" | "md"
  className?: string
}

export default function MyShopLogo({
  storeName = "MyShop",
  logoUrl,
  inverted = false,
  size = "md",
  className,
}: MyShopLogoProps) {
  const isDefaultMyShop = storeName.trim().toLowerCase() === "myshop"

  if (logoUrl) {
    return (
      <span className={clx("inline-flex items-center gap-2.5 min-w-0", className)}>
        <img
          src={logoUrl}
          alt={storeName}
          referrerPolicy="no-referrer"
          className={clx(
            "w-auto object-contain shrink-0",
            size === "sm" ? "h-6" : "h-7"
          )}
        />
        <span
          className={clx(
            "font-bold tracking-[-0.04em] truncate uppercase",
            size === "sm" ? "text-base" : "text-lg sm:text-xl",
            inverted ? "text-white" : "text-[var(--ms-fg-primary)]"
          )}
        >
          {storeName}
        </span>
      </span>
    )
  }

  return (
    <span
      className={clx(
        "inline-flex items-center gap-2.5 min-w-0 select-none",
        className
      )}
    >
      {/* Monograma geometrico MyShop: silhueta Shopify com dobra M afiada estilo Shein */}
      <svg
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={clx(
          "shrink-0 transition-transform duration-200 group-hover:scale-[1.03]",
          size === "sm" ? "h-7 w-7" : "h-8 w-8"
        )}
      >
        <rect
          x="1"
          y="6"
          width="34"
          height="29"
          rx="7"
          style={{
            fill: inverted ? "#FFFFFF" : "var(--ms-fg-primary, #09090B)",
          }}
        />
        <path
          d="M12.5 8V6C12.5 3.51472 14.5147 1.5 17 1.5H19C21.4853 1.5 23.5 3.51472 23.5 6V8"
          style={{
            stroke: inverted ? "#FFFFFF" : "var(--ms-fg-primary, #09090B)",
          }}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M10.5 26V14.5L18 21.5L25.5 14.5V26"
          style={{
            stroke: inverted ? "#09090B" : "var(--ms-bg-surface, #FFFFFF)",
          }}
          strokeWidth="2.75"
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
      </svg>

      {isDefaultMyShop ? (
        <span
          className={clx(
            "inline-flex items-baseline font-extrabold uppercase tracking-[-0.045em] leading-none",
            size === "sm" ? "text-[17px]" : "text-[20px] sm:text-[22px]",
            inverted ? "text-white" : "text-[var(--ms-fg-primary)]"
          )}
        >
          <span>MY</span>
          <span className="font-black tracking-[-0.03em]">SHOP</span>
        </span>
      ) : (
        <span
          className={clx(
            "font-bold tracking-[-0.03em] truncate",
            size === "sm" ? "text-base" : "text-lg sm:text-xl",
            inverted ? "text-white" : "text-[var(--ms-fg-primary)]"
          )}
        >
          {storeName}
        </span>
      )}
    </span>
  )
}
