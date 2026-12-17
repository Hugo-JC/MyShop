import { ArrowRightMini, SparklesMiniSolid } from "@medusajs/icons"
import { ThemeSettings } from "@lib/theme-engine/contracts"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

type AnnouncementBarProps = {
  announcement: ThemeSettings["announcement"]
  storeSlug?: string
  themeId?: string
}

export default function AnnouncementBar({
  announcement,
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
        {announcement.href ? (
          <LocalizedClientLink
            href={announcement.href}
            className="inline-flex items-center gap-2 hover:opacity-80 transition-opacity truncate"
          >
            {announcement.badge ? (
              <span
                className="shrink-0 rounded-md px-2 py-0.5 text-[10px] font-semibold"
                style={{
                  backgroundColor:
                    "var(--ms-announcement-badge-bg, rgba(255, 255, 255, 0.16))",
                  color:
                    "var(--ms-announcement-badge-fg, var(--ms-announcement-fg))",
                  border:
                    "1px solid var(--ms-announcement-badge-border, rgba(255, 255, 255, 0.24))",
                }}
              >
                {announcement.badge}
              </span>
            ) : (
              <SparklesMiniSolid className="w-3.5 h-3.5 shrink-0 opacity-85" />
            )}
            <span className="truncate">{announcement.text}</span>
            <ArrowRightMini className="w-3.5 h-3.5 shrink-0" />
          </LocalizedClientLink>
        ) : (
          <span className="inline-flex items-center gap-2 truncate">
            {announcement.badge ? (
              <span
                className="shrink-0 rounded-md px-2 py-0.5 text-[10px] font-semibold"
                style={{
                  backgroundColor:
                    "var(--ms-announcement-badge-bg, rgba(255, 255, 255, 0.16))",
                  color:
                    "var(--ms-announcement-badge-fg, var(--ms-announcement-fg))",
                  border:
                    "1px solid var(--ms-announcement-badge-border, rgba(255, 255, 255, 0.24))",
                }}
              >
                {announcement.badge}
              </span>
            ) : (
              <SparklesMiniSolid className="w-3.5 h-3.5 shrink-0 opacity-85" />
            )}
            <span className="truncate">{announcement.text}</span>
          </span>
        )}
      </div>
    </div>
  )
}
