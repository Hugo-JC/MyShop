const THUMBNAIL_SOURCES: Record<string, string> = {
  "/images/hero_myshop_abstract_cartoon.jpg":
    "/images/thumbs/hero-abstract-cartoon.webp",
  "/images/hero_sky_blue_wave.jpg": "/images/thumbs/hero-sky-blue.webp",
  "/images/hero_sky_blue_campaign_1796807809786.jpg":
    "/images/thumbs/hero-sky-blue-campaign.webp",
  "/images/hero_slate_minimal_campaign_1796807809547.jpg":
    "/images/thumbs/hero-slate-minimal.webp",
  "/images/storefront/hero-urban.webp": "/images/thumbs/hero-urban.webp",
  "/images/storefront/product-tee.webp": "/images/thumbs/product-tee.webp",
  "/images/storefront/product-sweatshirt.webp":
    "/images/thumbs/product-sweatshirt.webp",
  "/images/storefront/product-trousers.webp":
    "/images/thumbs/product-trousers.webp",
  "/images/storefront/product-mug.webp": "/images/thumbs/product-mug.webp",
}

const COMPACT_PREVIEW_SOURCES: Record<string, string> = {
  "/images/hero_myshop_abstract_cartoon.jpg":
    "/images/thumbs/hero-abstract-cartoon-wide.webp",
  "/images/hero_sky_blue_wave.jpg": "/images/thumbs/hero-sky-blue-wide.webp",
  "/images/hero_sky_blue_campaign_1796807809786.jpg":
    "/images/thumbs/hero-sky-blue-campaign-wide.webp",
  "/images/hero_slate_minimal_campaign_1796807809547.jpg":
    "/images/thumbs/hero-slate-minimal-wide.webp",
  "/images/story_mindshop_craft_1796807809700.jpg":
    "/images/thumbs/story-mindshop-craft-wide.webp",
}

export function thumbnailAssetSrc(src: string): string {
  return THUMBNAIL_SOURCES[src] ?? src
}

export function compactPreviewAssetSrc(src: string): string {
  return COMPACT_PREVIEW_SOURCES[src] ?? src
}
