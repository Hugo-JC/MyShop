import * as React from "react"
import { ExternalLink, Play } from "lucide-react"

export type VideoPreviewPlatform =
  | "youtube"
  | "vimeo"
  | "tiktok"
  | "instagram"
  | "direct"

export type ClassifiedVideo = {
  url: string
  platform: VideoPreviewPlatform
  vidstackSrc?: string
  embedUrl?: string
  label: string
}

const ALLOWED_VIDEO_HOSTS = [
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "youtu.be",
  "vimeo.com",
  "www.vimeo.com",
  "player.vimeo.com",
  "tiktok.com",
  "www.tiktok.com",
  "vm.tiktok.com",
  "vt.tiktok.com",
  "instagram.com",
  "www.instagram.com",
]

const TRUSTED_DIRECT_VIDEO_SUFFIXES = [
  "myshop.ao",
  "t3.storage.dev",
  "tigris.dev",
]

function isDisallowedPreviewHost(hostname: string): boolean {
  const lower = hostname.toLowerCase()
  const bare =
    lower.startsWith("[") && lower.endsWith("]") ? lower.slice(1, -1) : lower
  if (
    !bare ||
    bare === "localhost" ||
    bare === "127.0.0.1" ||
    bare === "::1" ||
    bare === "::" ||
    bare === "0.0.0.0" ||
    bare === "169.254.169.254" ||
    bare.endsWith(".local") ||
    bare.endsWith(".internal")
  ) {
    return true
  }
  if (bare.startsWith("fc") || bare.startsWith("fd") || bare.startsWith("fe80")) {
    return true
  }
  const ipv4Candidate = bare.startsWith("::ffff:") ? bare.slice(7) : bare
  return (
    /^0\./.test(ipv4Candidate) ||
    /^10\./.test(ipv4Candidate) ||
    /^127\./.test(ipv4Candidate) ||
    /^192\.168\./.test(ipv4Candidate) ||
    /^169\.254\./.test(ipv4Candidate) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(ipv4Candidate) ||
    /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(ipv4Candidate)
  )
}

export function classifyVideoUrl(rawUrl: string): ClassifiedVideo | null {
  const trimmed = rawUrl.trim()
  if (!trimmed) return null
  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    return null
  }
  if (parsed.protocol !== "https:") return null
  if (parsed.username || parsed.password) return null

  const host = parsed.hostname.toLowerCase()
  if (isDisallowedPreviewHost(host)) {
    return null
  }

  if (ALLOWED_VIDEO_HOSTS.includes(host)) {
    if (host.includes("youtu")) {
      let videoId: string | null = null
      if (host === "youtu.be") {
        videoId = parsed.pathname.split("/").filter(Boolean)[0] ?? null
      } else if (parsed.pathname.startsWith("/shorts/")) {
        videoId = parsed.pathname.split("/")[2] ?? null
      } else if (parsed.pathname.startsWith("/embed/")) {
        videoId = parsed.pathname.split("/")[2] ?? null
      } else {
        videoId = parsed.searchParams.get("v")
      }
      if (videoId && /^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
        return {
          url: parsed.toString(),
          platform: "youtube",
          vidstackSrc: `youtube/${videoId}`,
          label: "YouTube",
        }
      }
      return {
        url: parsed.toString(),
        platform: "youtube",
        label: "YouTube",
      }
    }

    if (host.includes("vimeo")) {
      const match = parsed.pathname.match(/\/(?:video\/)?(\d{5,15})/)
      const vimeoId = match?.[1]
      return {
        url: parsed.toString(),
        platform: "vimeo",
        vidstackSrc: vimeoId ? `vimeo/${vimeoId}` : undefined,
        label: "Vimeo",
      }
    }

    if (host.includes("tiktok")) {
      const match = parsed.pathname.match(/\/video\/(\d{6,25})/)
      const tiktokId = match?.[1]
      return {
        url: parsed.toString(),
        platform: "tiktok",
        embedUrl: tiktokId
          ? `https://www.tiktok.com/embed/v2/${encodeURIComponent(tiktokId)}`
          : undefined,
        label: "TikTok",
      }
    }

    return {
      url: parsed.toString(),
      platform: "instagram",
      label: "Instagram",
    }
  }

  const isTrustedDirectHost = TRUSTED_DIRECT_VIDEO_SUFFIXES.some(
    (suffix) => host === suffix || host.endsWith(`.${suffix}`)
  )
  if (isTrustedDirectHost && /\.(mp4|webm|m3u8|ogg)$/i.test(parsed.pathname)) {
    return {
      url: parsed.toString(),
      platform: "direct",
      vidstackSrc: parsed.toString(),
      label: "Vídeo Direto",
    }
  }

  return null
}

type VidstackModule = {
  MediaPlayer: React.ComponentType<Record<string, unknown>>
  MediaProvider: React.ComponentType<Record<string, unknown>>
  DefaultVideoLayout: React.ComponentType<Record<string, unknown>>
  defaultLayoutIcons: Record<string, unknown>
}

export const VideoPreview = ({
  url,
  title = "Pré-visualização do vídeo",
  className = "",
}: {
  url: string
  title?: string
  className?: string
}) => {
  const classified = React.useMemo(() => classifyVideoUrl(url), [url])
  const [vidstack, setVidstack] = React.useState<VidstackModule | null>(null)
  const [loadFailed, setLoadFailed] = React.useState(false)

  const needsVidstack = Boolean(classified?.vidstackSrc)

  React.useEffect(() => {
    if (!needsVidstack || vidstack || loadFailed) return
    let active = true
    Promise.all([
      import("@vidstack/react"),
      import("@vidstack/react/player/layouts/default"),
      import("@vidstack/react/player/styles/default/theme.css"),
      import("@vidstack/react/player/styles/default/layouts/video.css"),
    ])
      .then(([core, layouts]) => {
        if (!active) return
        setVidstack({
          MediaPlayer: core.MediaPlayer as unknown as VidstackModule["MediaPlayer"],
          MediaProvider: core.MediaProvider as unknown as VidstackModule["MediaProvider"],
          DefaultVideoLayout:
            layouts.DefaultVideoLayout as unknown as VidstackModule["DefaultVideoLayout"],
          defaultLayoutIcons:
            layouts.defaultLayoutIcons as unknown as VidstackModule["defaultLayoutIcons"],
        })
      })
      .catch(() => {
        if (active) setLoadFailed(true)
      })
    return () => {
      active = false
    }
  }, [needsVidstack, vidstack, loadFailed])

  if (!classified) {
    return null
  }

  if (classified.vidstackSrc && vidstack && !loadFailed) {
    const { MediaPlayer, MediaProvider, DefaultVideoLayout, defaultLayoutIcons } =
      vidstack
    return (
      <div
        className={`overflow-hidden rounded-[12px] border border-[var(--border-base)] bg-black ${className}`}
      >
        <MediaPlayer
          title={title}
          src={classified.vidstackSrc}
          playsInline
          crossOrigin
          className="aspect-video w-full"
        >
          <MediaProvider />
          <DefaultVideoLayout icons={defaultLayoutIcons} />
        </MediaPlayer>
      </div>
    )
  }

  if (classified.platform === "tiktok" && classified.embedUrl) {
    return (
      <div
        className={`overflow-hidden rounded-[12px] border border-[var(--border-base)] bg-[var(--myshop-surface-subtle)] ${className}`}
      >
        <iframe
          src={classified.embedUrl}
          title={title}
          loading="lazy"
          sandbox="allow-scripts allow-same-origin allow-presentation"
          referrerPolicy="strict-origin-when-cross-origin"
          className="h-[360px] w-full border-0"
        />
      </div>
    )
  }

  return (
    <div
      className={`flex items-center justify-between gap-3 rounded-[12px] border border-[var(--border-base)] bg-[var(--myshop-surface-subtle)] px-3.5 py-2.5 ${className}`}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-[var(--bg-base)] text-[var(--fg-base)]">
          <Play className="h-3.5 w-3.5" />
        </div>
        <div className="min-w-0">
          <p className="text-[12px] font-semibold text-[var(--fg-base)]">
            {classified.label}
          </p>
          <p className="truncate text-[11.5px] text-[var(--fg-subtle)]">
            {classified.url}
          </p>
        </div>
      </div>
      <a
        href={classified.url}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex shrink-0 items-center gap-1 rounded-[8px] border border-[var(--border-base)] bg-[var(--bg-base)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--fg-base)] hover:opacity-85"
      >
        Abrir
        <ExternalLink className="h-3 w-3" />
      </a>
    </div>
  )
}
