export const ALLOWED_RASTER_MIME_EXTENSIONS: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/webp": "webp",
}

export const MEDIA_UPLOAD_FOLDERS = [
  "products",
  "brand",
  "hero",
  "editorial",
  "themes",
] as const

export type MediaUploadFolder = (typeof MEDIA_UPLOAD_FOLDERS)[number]

export const MAX_PRODUCT_UPLOAD_BYTES = Math.floor(1.5 * 1024 * 1024)
export const MAX_BANNER_UPLOAD_BYTES = 4 * 1024 * 1024
export const MAX_UPLOAD_BYTES = MAX_BANNER_UPLOAD_BYTES

export function getMaxUploadBytesForFolder(folder?: string | null): number {
  const normalized = (folder || "").trim().toLowerCase()
  if (normalized === "products") {
    return MAX_PRODUCT_UPLOAD_BYTES
  }
  return MAX_BANNER_UPLOAD_BYTES
}

function formatMbLabel(bytes: number): string {
  const mb = bytes / (1024 * 1024)
  return Number.isInteger(mb) ? `${mb} MB` : `${mb.toFixed(1)} MB`
}

export function detectRasterMimeFromMagicBytes(
  buffer: Buffer
): "image/png" | "image/jpeg" | "image/webp" | null {
  if (buffer.length < 12) {
    return null
  }
  // PNG signature: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "image/png"
  }
  // JPEG signature: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg"
  }
  // WebP signature: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp"
  }
  return null
}

export type RasterUploadValidationResult =
  | {
      ok: true
      buffer: Buffer
      ext: string
      mimeType: "image/png" | "image/jpeg" | "image/webp"
    }
  | {
      ok: false
      errorCode: "FILE_TOO_LARGE" | "INVALID_DATA"
      message: string
    }

export function validateRasterImageUpload(input: {
  mimeType: string
  contentBase64: string
  folder?: string | null
  maxBytes?: number
}): RasterUploadValidationResult {
  const normalizedMime = input.mimeType.trim().toLowerCase()
  if (normalizedMime === "image/svg+xml" || normalizedMime.includes("svg")) {
    return {
      ok: false,
      errorCode: "INVALID_DATA",
      message:
        "Upload de ficheiros SVG bloqueado por seguranca. Utilize PNG, JPG ou WebP.",
    }
  }

  if (normalizedMime.startsWith("video/")) {
    return {
      ok: false,
      errorCode: "INVALID_DATA",
      message:
        "Upload de videos bloqueado. Utilize links externos do TikTok, Instagram ou YouTube.",
    }
  }

  const ext = ALLOWED_RASTER_MIME_EXTENSIONS[normalizedMime]
  if (!ext) {
    return {
      ok: false,
      errorCode: "INVALID_DATA",
      message: "Tipo de ficheiro nao suportado. Utilize PNG, JPG ou WebP.",
    }
  }

  const base64Clean = input.contentBase64
    .replace(/^data:[^;]+;base64,/i, "")
    .trim()
  if (!base64Clean || !/^[A-Za-z0-9+/=\s]+$/.test(base64Clean)) {
    return {
      ok: false,
      errorCode: "INVALID_DATA",
      message: "Conteudo base64 invalido.",
    }
  }

  const buffer = Buffer.from(base64Clean, "base64")
  if (buffer.length === 0) {
    return {
      ok: false,
      errorCode: "INVALID_DATA",
      message: "O ficheiro enviado esta vazio.",
    }
  }

  const limitBytes =
    typeof input.maxBytes === "number" && input.maxBytes > 0
      ? input.maxBytes
      : getMaxUploadBytesForFolder(input.folder)

  if (buffer.length > limitBytes) {
    return {
      ok: false,
      errorCode: "FILE_TOO_LARGE",
      message: `O ficheiro excede o limite permitido de ${formatMbLabel(limitBytes)} para esta pasta.`,
    }
  }

  const detectedMime = detectRasterMimeFromMagicBytes(buffer)
  if (!detectedMime) {
    return {
      ok: false,
      errorCode: "INVALID_DATA",
      message:
        "Assinatura binaria invalida. O ficheiro nao e uma imagem PNG, JPG ou WebP valida.",
    }
  }

  const expectedCanonical =
    normalizedMime === "image/jpg" ? "image/jpeg" : normalizedMime
  if (detectedMime !== expectedCanonical) {
    return {
      ok: false,
      errorCode: "INVALID_DATA",
      message: "O tipo MIME declarado nao corresponde ao conteudo real da imagem.",
    }
  }

  return {
    ok: true,
    buffer,
    ext: ALLOWED_RASTER_MIME_EXTENSIONS[detectedMime] || ext,
    mimeType: detectedMime,
  }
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

const DEFAULT_TRUSTED_DIRECT_VIDEO_SUFFIXES = [
  "myshop.ao",
  "t3.storage.dev",
  "tigris.dev",
]

function isDisallowedVideoHost(hostname: string): boolean {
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
  if (/^(0x[0-9a-f]+|\d+)$/i.test(bare)) {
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
    /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(ipv4Candidate) ||
    /^(22[4-9]|2[3-5]\d)\./.test(ipv4Candidate)
  )
}

function getConfiguredDirectVideoHosts(): { exact: Set<string>; suffixes: string[] } {
  const exact = new Set<string>()
  const suffixes = [...DEFAULT_TRUSTED_DIRECT_VIDEO_SUFFIXES]

  for (const rawBase of [
    process.env.TIGRIS_PUBLIC_URL,
    process.env.MEDUSA_BACKEND_URL,
  ]) {
    const trimmed = rawBase?.trim()
    if (!trimmed) continue
    try {
      const host = new URL(trimmed).hostname.toLowerCase()
      if (host && !isDisallowedVideoHost(host)) {
        exact.add(host)
      }
    } catch {
      // Ignore invalid env URL here; env validation handles it elsewhere.
    }
  }

  const extra = process.env.MEDIA_ALLOWED_VIDEO_HOSTS?.trim()
  if (extra) {
    for (const entry of extra.split(",")) {
      const normalized = entry.trim().toLowerCase().replace(/^\*\./, "").replace(/^\./, "")
      if (normalized && !isDisallowedVideoHost(normalized)) {
        exact.add(normalized)
        suffixes.push(normalized)
      }
    }
  }

  return { exact, suffixes }
}

function isTrustedDirectVideoHost(hostname: string): boolean {
  const host = hostname.toLowerCase()
  const { exact, suffixes } = getConfiguredDirectVideoHosts()
  if (exact.has(host)) return true
  return suffixes.some((suffix) => host === suffix || host.endsWith(`.${suffix}`))
}

export type VideoPlatform = "youtube" | "vimeo" | "tiktok" | "instagram" | "direct"

export function validateExternalVideoUrl(rawUrl: string):
  | { ok: true; url: string; platform: VideoPlatform }
  | { ok: false; message: string } {
  const trimmed = rawUrl.trim()
  if (!trimmed) {
    return { ok: false, message: "Informe um link de video valido." }
  }
  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    return { ok: false, message: "O endereco de video informado nao e um URL valido." }
  }
  if (parsed.protocol !== "https:") {
    return { ok: false, message: "O link de video deve comecar por https://." }
  }
  if (parsed.username || parsed.password || isDisallowedVideoHost(parsed.hostname)) {
    return { ok: false, message: "Endereco de video nao permitido." }
  }
  const host = parsed.hostname.toLowerCase()
  if (ALLOWED_VIDEO_HOSTS.includes(host)) {
    const platform: VideoPlatform = host.includes("youtu")
      ? "youtube"
      : host.includes("vimeo")
        ? "vimeo"
        : host.includes("tiktok")
          ? "tiktok"
          : "instagram"
    return { ok: true, url: parsed.toString(), platform }
  }
  if (/\.(mp4|webm|m3u8|ogg)$/i.test(parsed.pathname) && isTrustedDirectVideoHost(host)) {
    return { ok: true, url: parsed.toString(), platform: "direct" }
  }
  return {
    ok: false,
    message:
      "Use links https:// do YouTube, Vimeo, TikTok, Instagram ou CDN autorizado (.mp4/.webm/.m3u8).",
  }
}
