import { ArrowRightMini } from "@medusajs/icons"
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
      className="ms-eyebrow w-full py-2.5 px-4 bg-[var(--ms-announcement-bg)] text-[var(--ms-announcement-fg)] text-[11.5px] font-medium"
    >
      <div className="content-container flex items-center justify-center">
        {(() => {
          const badgeStyle = elementButtonStyle(elements, "announcement.badge")
          const textStyle = elementTextStyle(elements, "announcement.text")
          const inner = (
            <>
              {announcement.badge && (
                <>
                  <span className="shrink-0 font-semibold" style={badgeStyle}>
                    {announcement.badge}
                  </span>
                  <span aria-hidden="true" className="shrink-0 opacity-40">
                    ·
                  </span>
                </>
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
