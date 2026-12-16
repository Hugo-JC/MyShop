import { MedusaContainer } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { syncAllStoresWithMedusa } from "../../lib/store-sync"
import {
  DEFAULT_SECTIONS,
  OBSIDIAN_NOIR_DEFAULT_SETTINGS,
  OFFICIAL_THEME_PRESETS,
  SKY_BLUE_DEFAULT_SETTINGS,
  SLATE_MINIMAL_DEFAULT_SETTINGS,
  validateMindshopTheme,
  wrapSections,
} from "../../lib/theme-guardrails"
import MyshopModuleService from "./service"

export async function seedThemes(container: MedusaContainer) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const myshopService = container.resolve<MyshopModuleService>("myshop")

  const existingReleases = await myshopService.listThemeReleases()
  const existingReleaseKeys = new Set(
    existingReleases.map((r) => `${r.theme_id}@${r.version}`)
  )
  for (const preset of OFFICIAL_THEME_PRESETS) {
    if (!existingReleaseKeys.has(`${preset.theme_id}@${preset.version}`)) {
      await myshopService.createThemeReleases({
        theme_id: preset.theme_id,
        version: preset.version,
        name: preset.name,
        description: preset.description,
        engine_api_version: preset.engine_api_version,
        release_status: preset.release_status,
        manifest: preset.manifest as unknown as Record<string, unknown>,
        default_settings:
          preset.default_settings as unknown as Record<string, unknown>,
        default_sections: wrapSections(preset.default_sections),
      })
    }
  }
  if (existingReleases.length === 0) {
    logger.info(
      "[myshop] Seeded official theme releases (obsidian-noir@1.0.0, sky-blue@1.0.0, slate-minimal@1.0.0)"
    )
  }

  const existingStores = await myshopService.listMyshopStores()
  if (existingStores.length === 0) {
    const flagshipStore = await myshopService.createMyshopStores({
      name: "Flagship Store",
      slug: "flagship-store",
      status: "active",
      primary_domain: "flagship-store.myshop.local",
      default_country_code: "dk",
    })
    await myshopService.createStoreDomains({
      store_id: flagshipStore.id,
      hostname: "flagship-store.myshop.local",
      is_primary: true,
      verification_status: "verified",
    })
    const flagshipValidation = validateMindshopTheme(
      OBSIDIAN_NOIR_DEFAULT_SETTINGS,
      DEFAULT_SECTIONS
    )
    const flagshipInstallation = await myshopService.createThemeInstallations({
      store_id: flagshipStore.id,
      theme_id: "obsidian-noir",
      theme_version: "1.0.0",
      status: "active",
      schema_version: "1.0.0",
      published_revision: 1,
      settings_json:
        OBSIDIAN_NOIR_DEFAULT_SETTINGS as unknown as Record<string, unknown>,
      draft_settings_json:
        OBSIDIAN_NOIR_DEFAULT_SETTINGS as unknown as Record<string, unknown>,
      sections_json: wrapSections(DEFAULT_SECTIONS),
      draft_sections_json: wrapSections(DEFAULT_SECTIONS),
      validation_report:
        flagshipValidation.report as unknown as Record<string, unknown>,
    })
    await myshopService.createThemePublications({
      store_id: flagshipStore.id,
      installation_id: flagshipInstallation.id,
      publication_number: 1,
      theme_id: "obsidian-noir",
      theme_version: "1.0.0",
      settings_snapshot:
        OBSIDIAN_NOIR_DEFAULT_SETTINGS as unknown as Record<string, unknown>,
      sections_snapshot: wrapSections(DEFAULT_SECTIONS),
      validation_report:
        flagshipValidation.report as unknown as Record<string, unknown>,
      published_by: "system",
      published_at: new Date(),
    })

    const aurora = await myshopService.createMyshopStores({
      name: "Aurora Cove",
      slug: "aurora-cove",
      status: "active",
      primary_domain: "aurora-cove.myshop.local",
      default_country_code: "dk",
    })
    await myshopService.createStoreDomains({
      store_id: aurora.id,
      hostname: "aurora-cove.myshop.local",
      is_primary: true,
      verification_status: "verified",
    })
    const auroraValidation = validateMindshopTheme(
      SKY_BLUE_DEFAULT_SETTINGS,
      DEFAULT_SECTIONS
    )
    const auroraInstallation = await myshopService.createThemeInstallations({
      store_id: aurora.id,
      theme_id: "sky-blue",
      theme_version: "1.0.0",
      status: "active",
      schema_version: "1.0.0",
      published_revision: 1,
      settings_json:
        SKY_BLUE_DEFAULT_SETTINGS as unknown as Record<string, unknown>,
      draft_settings_json:
        SKY_BLUE_DEFAULT_SETTINGS as unknown as Record<string, unknown>,
      sections_json: wrapSections(DEFAULT_SECTIONS),
      draft_sections_json: wrapSections(DEFAULT_SECTIONS),
      validation_report:
        auroraValidation.report as unknown as Record<string, unknown>,
    })
    await myshopService.createThemePublications({
      store_id: aurora.id,
      installation_id: auroraInstallation.id,
      publication_number: 1,
      theme_id: "sky-blue",
      theme_version: "1.0.0",
      settings_snapshot:
        SKY_BLUE_DEFAULT_SETTINGS as unknown as Record<string, unknown>,
      sections_snapshot: wrapSections(DEFAULT_SECTIONS),
      validation_report:
        auroraValidation.report as unknown as Record<string, unknown>,
      published_by: "system",
      published_at: new Date(),
    })

    const nord = await myshopService.createMyshopStores({
      name: "Atelier Nord",
      slug: "atelier-nord",
      status: "active",
      primary_domain: "atelier-nord.myshop.local",
      default_country_code: "dk",
    })
    await myshopService.createStoreDomains({
      store_id: nord.id,
      hostname: "atelier-nord.myshop.local",
      is_primary: true,
      verification_status: "verified",
    })
    const nordValidation = validateMindshopTheme(
      SLATE_MINIMAL_DEFAULT_SETTINGS,
      DEFAULT_SECTIONS
    )
    const nordInstallation = await myshopService.createThemeInstallations({
      store_id: nord.id,
      theme_id: "slate-minimal",
      theme_version: "1.0.0",
      status: "active",
      schema_version: "1.0.0",
      published_revision: 1,
      settings_json:
        SLATE_MINIMAL_DEFAULT_SETTINGS as unknown as Record<string, unknown>,
      draft_settings_json:
        SLATE_MINIMAL_DEFAULT_SETTINGS as unknown as Record<string, unknown>,
      sections_json: wrapSections(DEFAULT_SECTIONS),
      draft_sections_json: wrapSections(DEFAULT_SECTIONS),
      validation_report:
        nordValidation.report as unknown as Record<string, unknown>,
    })
    await myshopService.createThemePublications({
      store_id: nord.id,
      installation_id: nordInstallation.id,
      publication_number: 1,
      theme_id: "slate-minimal",
      theme_version: "1.0.0",
      settings_snapshot:
        SLATE_MINIMAL_DEFAULT_SETTINGS as unknown as Record<string, unknown>,
      sections_snapshot: wrapSections(DEFAULT_SECTIONS),
      validation_report:
        nordValidation.report as unknown as Record<string, unknown>,
      published_by: "system",
      published_at: new Date(),
    })

    logger.info(
      "[myshop] Seeded multi-tenant demo stores (flagship-store, aurora-cove, atelier-nord)"
    )
  }

  // Ensure every store has a dedicated sales channel linked to the publishable key and synced with Medusa Store
  try {
    const syncSummary = await syncAllStoresWithMedusa(container)
    if (syncSummary.channel_repaired_count > 0 || syncSummary.created_count > 0) {
      logger.info(
        `[myshop] Store sync completed: ${syncSummary.synced_count} total, ${syncSummary.channel_repaired_count} channels linked`
      )
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error)
    logger.warn(`[myshop] Deferred store channel sync during seed: ${msg}`)
  }
}
