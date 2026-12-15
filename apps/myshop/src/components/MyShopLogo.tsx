"use client"

import React from "react"

export type MyShopLogoSize = "xs" | "sm" | "md" | "lg" | "xl" | "2xl"
export type MyShopLogoVariant = "lockup" | "icon" | "wordmark"
export type MyShopLogoTone = "light" | "dark"

export const MYSHOP_BRAND_ASSETS = {
  iconLight: "/images/brand/myshop-icon.svg",
  iconDark: "/images/brand/myshop-icon-dark.svg",
  lockupLight: "/images/brand/myshop-lockup-light.svg",
  lockupDark: "/images/brand/myshop-lockup-dark.svg",
  docsFolder: "docs/design/logo",
} as const

const SIZE_MAP: Record<
  MyShopLogoSize,
  { iconClass: string; textClass: string; gapClass: string }
> = {
  xs: { iconClass: "h-[18px] w-[18px]", textClass: "text-[14px]", gapClass: "gap-2" },
  sm: { iconClass: "h-[22px] w-[22px]", textClass: "text-[15px]", gapClass: "gap-2" },
  md: { iconClass: "h-7 w-7", textClass: "text-[17px]", gapClass: "gap-2.5" },
  lg: { iconClass: "h-9 w-9", textClass: "text-[22px]", gapClass: "gap-3" },
  xl: { iconClass: "h-12 w-12", textClass: "text-[28px]", gapClass: "gap-3.5" },
  "2xl": { iconClass: "h-16 w-16", textClass: "text-[36px]", gapClass: "gap-4" },
}

type MyShopLogoProps = {
  size?: MyShopLogoSize
  variant?: MyShopLogoVariant
  tone?: MyShopLogoTone
  className?: string
}

/**
 * Componente oficial do logotipo MyShop com variantes de tamanho e tom
 * documentadas em `docs/design/LOGO.md`.
 */
export function MyShopLogo({
  size = "md",
  variant = "lockup",
  tone = "light",
  className = "",
}: MyShopLogoProps) {
  const scale = SIZE_MAP[size]
  const bagFill = tone === "dark" ? "#FFFFFF" : "#1F2937"
  const innerStroke = tone === "dark" ? "#1A1C20" : "#FFFFFF"
  const textColor = tone === "dark" ? "text-white" : "text-[#1A1C20]"

  return (
    <span
      className={`inline-flex items-center whitespace-nowrap shrink-0 ${scale.gapClass} ${className}`}
    >
      {variant !== "wordmark" && (
        <svg
          viewBox="0 0 36 36"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
          className={`${scale.iconClass} shrink-0`}
        >
          <rect x="1" y="6" width="34" height="29" rx="9" fill={bagFill} />
          <path
            d="M12.5 8V6C12.5 3.51472 14.5147 1.5 17 1.5H19C21.4853 1.5 23.5 3.51472 23.5 6V8"
            stroke={bagFill}
            strokeWidth="2.3"
            strokeLinecap="round"
          />
          <path
            d="M10.5 25.5V15L18 21.5L25.5 15V25.5"
            stroke={innerStroke}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}

      {variant !== "icon" && (
        <span
          className={`font-semibold tracking-[-0.02em] leading-none ${scale.textClass} ${textColor}`}
        >
          MyShop
        </span>
      )}
    </span>
  )
}
