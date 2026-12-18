import heroMyshopAbstract from "../assets/images/hero_myshop_abstract_cartoon.jpg"
import heroSkyBlueCampaign from "../assets/images/hero_sky_blue_campaign_1796807809786.jpg"
import heroSkyBlueWave from "../assets/images/hero_sky_blue_wave.jpg"
import heroSlateMinimalCampaign from "../assets/images/hero_slate_minimal_campaign_1796807809547.jpg"
import myshopLogoSvg from "../assets/images/myshop-logo.svg"
import storyMindshopCraft from "../assets/images/story_mindshop_craft_1796807809700.jpg"
import obsidianCover from "../assets/themes/obsidian-noir.jpg"
import skyBlueCover from "../assets/themes/sky-blue.jpg"
import slateMinimalCover from "../assets/themes/slate-minimal.jpg"
import { STOREFRONT_BASE_URL } from "./design-tokens"
import { resolveAdminAssetUrl } from "./resolve-admin-asset-url"

export const BUNDLED_ADMIN_ASSETS: Record<string, string> = {
  "/images/hero_myshop_abstract_cartoon.jpg": heroMyshopAbstract,
  "/images/hero_sky_blue_wave.jpg": heroSkyBlueWave,
  "/images/hero_sky_blue_campaign_1796807809786.jpg": heroSkyBlueCampaign,
  "/images/hero_slate_minimal_campaign_1796807809547.jpg":
    heroSlateMinimalCampaign,
  "/images/story_mindshop_craft_1796807809700.jpg": storyMindshopCraft,
  "/images/myshop-logo.svg": myshopLogoSvg,
  "/images/themes/obsidian-noir.jpg": obsidianCover,
  "/images/themes/sky-blue.jpg": skyBlueCover,
  "/images/themes/slate-minimal.jpg": slateMinimalCover,
}

export function resolveBundledAdminAssetUrl(
  url?: string | null
): string | null {
  return resolveAdminAssetUrl(url, BUNDLED_ADMIN_ASSETS, STOREFRONT_BASE_URL)
}
