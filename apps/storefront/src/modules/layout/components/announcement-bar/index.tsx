import { ArrowRightMini, SparklesMiniSolid } from "@medusajs/icons"
import type {
  ElementStyleMap,
  ThemeSettings,
} from "@lib/theme-engine/contracts"
import {
  elementButtonStyle,
  elementTextStyle,
} from "@lib/theme-engine/elements"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

type AnnouncementBarProps = {
  announcement: ThemeSettings["announcement"]
  storeSlug?: string
  themeId?: string
  elements?: ElementStyleMap
}

export default function AnnouncementBar({
  announcement,
  elements,
}: AnnouncementBarProps) {
  if (!announcement.enabled) {
    return null
  }

  return (
    <div
      data-testid="mindshop-announcement-bar"
      className="w-full py-2 px-4 bg-[var(--ms-announcement-bg)] text-[var(--ms-announcement-fg)] text-[11px] font-medium tracking-normal"
    >
      <div className="content-container flex items-center justify-center">
        {(() => {
          const badgeStyle = {
            backgroundColor:
              "var(--ms-announcement-badge-bg, rgba(255, 255, 255, 0.16))",
            color: "var(--ms-announcement-badge-fg, var(--ms-announcement-fg))",
            border:
              "1px solid var(--ms-announcement-badge-border, rgba(255, 255, 255, 0.24))",
            ...elementButtonStyle(elements, "announcement.badge"),
          }
          const textStyle = elementTextStyle(elements, "announcement.text")
          const inner = (
            <>
              {announcement.badge ? (
                <span
                  className="shrink-0 rounded-md px-2 py-0.5 text-[10px] font-semibold"
                  style={badgeStyle}
                >
                  {announcement.badge}
                </span>
              ) : (
                <SparklesMiniSolid className="w-3.5 h-3.5 shrink-0 opacity-85" />
              )}
              <span className="truncate" style={textStyle}>
                {announcement.text}
              </span>
            </>
          )
          return announcement.href ? (
            <LocalizedClientLink
              href={announcement.href}
              className="inline-flex items-center gap-2 truncate transition-opacity hover:opacity-80"
            >
              {inner}
              <ArrowRightMini className="w-3.5 h-3.5 shrink-0" />
            </LocalizedClientLink>
          ) : (
            <span className="inline-flex items-center gap-2 truncate">
              {inner}
            </span>
          )
        })()}
      </div>
    </div>
  )
}
