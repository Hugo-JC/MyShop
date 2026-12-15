import { HttpTypes } from "@medusajs/types"
import { isVariantInStock } from "./inventory"

export type CardImageCandidate = {
  url?: string | null
}

export function resolveCardImages(
  thumbnail?: string | null,
  images?: CardImageCandidate[] | null
): {
  primaryImage?: string
  secondaryImage?: string
} {
  const normalizedThumbnail =
    typeof thumbnail === "string" && thumbnail.trim().length > 0
      ? thumbnail.trim()
      : undefined

  const galleryUrls = (images ?? [])
    .map((img) => (typeof img?.url === "string" ? img.url.trim() : ""))
    .filter((url) => url.length > 0)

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
