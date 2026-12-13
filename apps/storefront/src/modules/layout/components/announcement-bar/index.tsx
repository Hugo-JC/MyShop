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
            <SparklesMiniSolid className="w-3.5 h-3.5 shrink-0 opacity-85" />
            <span className="truncate">{announcement.text}</span>
            <ArrowRightMini className="w-3.5 h-3.5 shrink-0" />
          </LocalizedClientLink>
        ) : (
          <span className="inline-flex items-center gap-2 truncate">
            <SparklesMiniSolid className="w-3.5 h-3.5 shrink-0 opacity-85" />
            <span className="truncate">{announcement.text}</span>
          </span>
        )}
      </div>
    </div>
  )
}
