import { ThemeSettings } from "@lib/theme-engine/contracts"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

type AnnouncementBarProps = {
  announcement: ThemeSettings["announcement"]
  storeSlug: string
  themeId: string
}

export default function AnnouncementBar({
  announcement,
  storeSlug,
  themeId,
}: AnnouncementBarProps) {
  if (!announcement.enabled) {
    return null
  }

  return (
    <div
      data-testid="mindshop-announcement-bar"
      className="w-full min-h-[34px] px-4 py-1.5 border-b border-[var(--ms-border-subtle)]/70 bg-[var(--ms-announcement-bg)] text-[var(--ms-announcement-fg)] text-[11px] font-medium tracking-normal"
    >
      <div className="content-container flex items-center justify-between gap-4">
        <span className="hidden small:inline-block opacity-70 text-[10px] uppercase tracking-wider shrink-0">
          {storeSlug} &middot; {themeId}
        </span>

        <div className="flex-1 text-center truncate">
          {announcement.href ? (
            <LocalizedClientLink
              href={announcement.href}
              className="hover:underline underline-offset-2"
            >
              {announcement.text}
            </LocalizedClientLink>
          ) : (
            <span>{announcement.text}</span>
          )}
        </div>

        <LocalizedClientLink
          href="/theme-studio"
          className="hidden small:inline-block opacity-80 hover:opacity-100 hover:text-[var(--ms-accent)] underline underline-offset-2 text-[11px] shrink-0 transition-colors"
          data-testid="announcement-studio-link"
        >
          Estudio de Temas
        </LocalizedClientLink>
      </div>
    </div>
  )
}
