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
            className="hover:opacity-75 transition-opacity truncate"
          >
            {announcement.text}
          </LocalizedClientLink>
        ) : (
          <span className="truncate">{announcement.text}</span>
        )}
      </div>
    </div>
  )
}
