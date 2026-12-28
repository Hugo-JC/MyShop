"use client"

import * as React from "react"
import { ExternalLink, Play } from "lucide-react"

type VideoPlatform = "youtube" | "vimeo" | "tiktok" | "instagram" | "direct"

type ParsedVideo = {
  url: string
  platform: VideoPlatform
  vidstackSrc?: string
  embedUrl?: string
  label: string
}

function parseSafeVideoUrl(rawUrl: string): ParsedVideo | null {
  const trimmed = rawUrl.trim()
  if (!trimmed) return null
  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    return null
  }
  if (parsed.protocol !== "https:" || parsed.username || parsed.password) {
    return null
  }
  const host = parsed.hostname.toLowerCase()
  if (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "::1" ||
    host === "169.254.169.254" ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
  ) {
    return null
  }
  if (host.includes("youtu")) {
    let id: string | null = null
    if (host === "youtu.be") id = parsed.pathname.split("/").filter(Boolean)[0] ?? null
    else if (parsed.pathname.startsWith("/shorts/")) id = parsed.pathname.split("/")[2] ?? null
    else if (parsed.pathname.startsWith("/embed/")) id = parsed.pathname.split("/")[2] ?? null
    else id = parsed.searchParams.get("v")
    return {
      url: parsed.toString(),
      platform: "youtube",
      vidstackSrc: id && /^[a-zA-Z0-9_-]{6,20}$/.test(id) ? `youtube/${id}` : undefined,
      label: "YouTube",
    }
  }
  if (host.includes("vimeo")) {
    const id = parsed.pathname.match(/\/(?:video\/)?(\d{5,15})/)?.[1]
    return {
      url: parsed.toString(),
      platform: "vimeo",
      vidstackSrc: id ? `vimeo/${id}` : undefined,
      label: "Vimeo",
    }
  }
  if (host.includes("tiktok")) {
    const id = parsed.pathname.match(/\/video\/(\d{6,25})/)?.[1]
    return {
      url: parsed.toString(),
      platform: "tiktok",
      embedUrl: id
        ? `https://www.tiktok.com/embed/v2/${encodeURIComponent(id)}`
        : undefined,
      label: "TikTok",
    }
  }
  if (host.includes("instagram")) {
    return { url: parsed.toString(), platform: "instagram", label: "Instagram" }
  }
  if (/\.(mp4|webm|m3u8|ogg)$/i.test(parsed.pathname)) {
    return {
      url: parsed.toString(),
      platform: "direct",
      vidstackSrc: parsed.toString(),
      label: "Vídeo",
    }
  }
  return null
}

type VidstackBundle = {
  MediaPlayer: React.ComponentType<Record<string, unknown>>
  MediaProvider: React.ComponentType<Record<string, unknown>>
  DefaultVideoLayout: React.ComponentType<Record<string, unknown>>
  defaultLayoutIcons: Record<string, unknown>
}

export default function ProductVideoPreview({
  url,
  title = "Vídeo do produto",
}: {
  url: string
  title?: string
}) {
  const video = React.useMemo(() => parseSafeVideoUrl(url), [url])
  const [bundle, setBundle] = React.useState<VidstackBundle | null>(null)
  const [failed, setFailed] = React.useState(false)

  React.useEffect(() => {
    if (!video?.vidstackSrc || bundle || failed) return
    let mounted = true
    Promise.all([
      import("@vidstack/react"),
      import("@vidstack/react/player/layouts/default"),
      import("@vidstack/react/player/styles/default/theme.css"),
      import("@vidstack/react/player/styles/default/layouts/video.css"),
    ])
      .then(([core, layouts]) => {
        if (!mounted) return
        setBundle({
          MediaPlayer: core.MediaPlayer as unknown as VidstackBundle["MediaPlayer"],
          MediaProvider: core.MediaProvider as unknown as VidstackBundle["MediaProvider"],
          DefaultVideoLayout:
            layouts.DefaultVideoLayout as unknown as VidstackBundle["DefaultVideoLayout"],
          defaultLayoutIcons:
            layouts.defaultLayoutIcons as unknown as VidstackBundle["defaultLayoutIcons"],
        })
      })
      .catch(() => {
        if (mounted) setFailed(true)
      })
    return () => {
      mounted = false
    }
  }, [video?.vidstackSrc, bundle, failed])

  if (!video) return null

  if (video.vidstackSrc && bundle && !failed) {
    const { MediaPlayer, MediaProvider, DefaultVideoLayout, defaultLayoutIcons } = bundle
    return (
      <div className="overflow-hidden rounded-xl border border-black/10 bg-black">
        <MediaPlayer
          title={title}
          src={video.vidstackSrc}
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

  if (video.platform === "tiktok" && video.embedUrl) {
    return (
      <div className="overflow-hidden rounded-xl border border-black/10 bg-neutral-50">
        <iframe
          src={video.embedUrl}
          title={title}
          loading="lazy"
          sandbox="allow-scripts allow-same-origin allow-presentation"
          referrerPolicy="strict-origin-when-cross-origin"
          className="h-[420px] w-full border-0"
        />
      </div>
    )
  }

  return (
    <a
      href={video.url}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center justify-between gap-3 rounded-xl border border-black/10 bg-neutral-50 px-4 py-3 text-sm hover:bg-neutral-100"
    >
      <span className="flex items-center gap-2 font-medium text-neutral-900">
        <Play className="h-4 w-4" />
        Ver vídeo no {video.label}
      </span>
      <ExternalLink className="h-4 w-4 text-neutral-500" />
    </a>
  )
}
