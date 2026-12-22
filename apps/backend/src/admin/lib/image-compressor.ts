import imageCompression from "browser-image-compression"

export type ImageCompressionPreset = "product" | "banner" | "logo"

export interface ImageCompressionOptions {
  maxSizeMB?: number
  maxWidthOrHeight?: number
  quality?: number
  skipIfWebpUnderBytes?: number
}

const PRESET_DEFAULTS: Record<ImageCompressionPreset, Required<ImageCompressionOptions>> = {
  product: {
    maxSizeMB: 0.3,
    maxWidthOrHeight: 1200,
    quality: 0.82,
    skipIfWebpUnderBytes: 250 * 1024,
  },
  banner: {
    maxSizeMB: 0.6,
    maxWidthOrHeight: 1600,
    quality: 0.85,
    skipIfWebpUnderBytes: 350 * 1024,
  },
  logo: {
    maxSizeMB: 0.25,
    maxWidthOrHeight: 800,
    quality: 0.88,
    skipIfWebpUnderBytes: 200 * 1024,
  },
}

const ALLOWED_INPUT_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
])

export function sanitizeImageBaseName(filename: string): string {
  const withoutExt = filename.replace(/\.[^/.]+$/, "")
  const normalized = withoutExt
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64)
  return normalized || "imagem"
}

export function isAllowedImageFile(file: File): boolean {
  const mime = (file.type || "").trim().toLowerCase()
  if (!mime) {
    return /\.(jpe?g|png|webp)$/i.test(file.name)
  }
  return ALLOWED_INPUT_MIME_TYPES.has(mime)
}

export function isVideoFile(file: File): boolean {
  const mime = (file.type || "").trim().toLowerCase()
  if (mime.startsWith("video/")) return true
  return /\.(mp4|mov|webm|mkv|avi|m4v|3gp)$/i.test(file.name)
}

export function isSvgFile(file: File): boolean {
  const mime = (file.type || "").trim().toLowerCase()
  return mime === "image/svg+xml" || mime.includes("svg") || /\.svgz?$/i.test(file.name)
}

export async function compressImageFile(
  file: File,
  preset: ImageCompressionPreset = "product",
  customOptions?: ImageCompressionOptions
): Promise<File> {
  if (isVideoFile(file)) {
    throw new Error(
      "Vídeos não podem ser enviados diretamente. Cole um link externo do TikTok, Instagram ou YouTube."
    )
  }

  if (isSvgFile(file)) {
    throw new Error(
      "Ficheiros SVG são bloqueados por segurança. Utilize JPG, PNG ou WebP."
    )
  }

  if (!isAllowedImageFile(file)) {
    throw new Error(
      `Formato não suportado (${file.type || file.name}). Utilize JPG, PNG ou WebP.`
    )
  }

  const defaults = PRESET_DEFAULTS[preset]
  const opts = {
    maxSizeMB: customOptions?.maxSizeMB ?? defaults.maxSizeMB,
    maxWidthOrHeight: customOptions?.maxWidthOrHeight ?? defaults.maxWidthOrHeight,
    quality: customOptions?.quality ?? defaults.quality,
    skipIfWebpUnderBytes:
      customOptions?.skipIfWebpUnderBytes ?? defaults.skipIfWebpUnderBytes,
  }

  const baseName = sanitizeImageBaseName(file.name)

  // Skip unnecessary recompression when already a lightweight WebP image.
  if (file.type === "image/webp" && file.size <= opts.skipIfWebpUnderBytes) {
    return new File([file], `${baseName}.webp`, {
      type: "image/webp",
      lastModified: file.lastModified || Date.now(),
    })
  }

  const compressedBlob = await imageCompression(file, {
    maxSizeMB: opts.maxSizeMB,
    maxWidthOrHeight: opts.maxWidthOrHeight,
    useWebWorker: true,
    fileType: "image/webp",
    initialQuality: opts.quality,
  })

  return new File([compressedBlob], `${baseName}.webp`, {
    type: "image/webp",
    lastModified: Date.now(),
  })
}

export function compressProductImage(
  file: File,
  customOptions?: ImageCompressionOptions
): Promise<File> {
  return compressImageFile(file, "product", customOptions)
}
