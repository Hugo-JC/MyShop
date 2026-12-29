import { HttpTypes } from "@medusajs/types"
import { isVariantInStock } from "./inventory"

export type CardImageCandidate = {
  url?: string | null
}

const BACKEND_ORIGIN = (
  process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL || "http://localhost:9000"
).replace(/\/+$/, "")

export function resolveMediaUrl(raw?: string | null): string | undefined {
  if (typeof raw !== "string") return undefined
  const trimmed = raw.trim()
  if (!trimmed) return undefined
  if (trimmed.startsWith("/media/") || trimmed.startsWith("/static/uploads/")) {
    return `${BACKEND_ORIGIN}${trimmed}`
  }
  return trimmed
}

export function resolveCardImages(
  thumbnail?: string | null,
  images?: CardImageCandidate[] | null
): {
  primaryImage?: string
  secondaryImage?: string
} {
  const normalizedThumbnail = resolveMediaUrl(thumbnail)

  const galleryUrls = (images ?? [])
    .map((img) => resolveMediaUrl(img?.url))
    .filter((url): url is string => Boolean(url))

  const primaryImage = normalizedThumbnail || galleryUrls[0]
  if (!primaryImage) {
    return {}
  }

  const secondaryImage = galleryUrls.find((url) => url !== primaryImage)
  return { primaryImage, secondaryImage }
}

export function pickQuickAddVariant(
  variants?: HttpTypes.StoreProductVariant[] | null
): HttpTypes.StoreProductVariant | undefined {
  if (!variants || variants.length === 0) {
    return undefined
  }
  return variants.find((variant) => isVariantInStock(variant)) || variants[0]
}
