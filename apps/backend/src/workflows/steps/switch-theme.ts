import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import {
  bumpCacheNamespaceVersion,
  invalidateCachePrefix,
} from "../../lib/cache"
import { enqueueBackgroundJob } from "../../lib/queue"
import { notifyStorefrontRevalidate } from "../../lib/storefront-revalidate"
import {
  SectionInstance,
  ThemeSettings,
  unwrapSections,
  validateMindshopTheme,
  wrapSections,
} from "../../lib/theme-guardrails"
import { MYSHOP_MODULE } from "../../modules/myshop"
import MyshopModuleService from "../../modules/myshop/service"

type SwitchThemeInput = {
  store_id: string
  theme_id: string
  theme_version: string
  publish_immediately?: boolean
  published_by?: string
}

export const switchThemeStep = createStep(
  "switch-theme",
  async (input: SwitchThemeInput, { container }) => {
    const myshopService = container.resolve<MyshopModuleService>(MYSHOP_MODULE)

    const releases = await myshopService.listThemeReleases({
      theme_id: input.theme_id,
      version: input.theme_version,
      release_status: "published",
    })

    if (releases.length === 0) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Tema '${input.theme_id}@${input.theme_version}' nao encontrado no Registry`
      )
    }

    const installations = await myshopService.listThemeInstallations({
      store_id: input.store_id,
    })

    if (installations.length === 0) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Loja '${input.store_id}' nao possui tema instalado`
      )
    }

    const store = await myshopService
      .retrieveMyshopStore(input.store_id)
      .catch(() => null)

    const release = releases[0]
    const current = installations[0]
    const currentSettings = (current.settings_json ||
      current.draft_settings_json) as unknown as Partial<ThemeSettings> | undefined
    const presetSettings = release.default_settings as unknown as ThemeSettings
    const presetSections = unwrapSections(
      release.default_sections
    ) as SectionInstance[]

    const preservedBrand = {
      ...presetSettings.brand,
      ...(currentSettings?.brand ?? {}),
      store_name:
        currentSettings?.brand?.store_name ||
        store?.name ||
        presetSettings.brand.store_name,
    }

    const mergedSettings: ThemeSettings = {
      ...presetSettings,
      brand: preservedBrand,
      announcement: currentSettings?.announcement
        ? { ...presetSettings.announcement, ...currentSettings.announcement }
        : presetSettings.announcement,
      hero: currentSettings?.hero?.badge
        ? { ...presetSettings.hero, badge: currentSettings.hero.badge }
        : presetSettings.hero,
      footer: {
        ...presetSettings.footer,
        ...(currentSettings?.footer ?? {}),
        show_mindshop_signature: true,
        copyright_owner: preservedBrand.store_name,
      },
    }

    const validation = validateMindshopTheme(mergedSettings, presetSections)
    if (!validation.valid || !validation.settings || !validation.sections) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        validation.report.errors.join(" | ")
      )
    }

    const nextRevision = input.publish_immediately
      ? (current.published_revision || 0) + 1
      : current.published_revision

    const settingsRecord = validation.settings as unknown as Record<
      string,
      unknown
    >
    const wrappedSections = wrapSections(validation.sections)
    const reportRecord = validation.report as unknown as Record<string, unknown>

    const updated = await myshopService.updateThemeInstallations({
      id: current.id,
      theme_id: release.theme_id,
      theme_version: release.version,
      published_revision: nextRevision,
      draft_settings_json: settingsRecord,
      draft_sections_json: wrappedSections,
      ...(input.publish_immediately
        ? {
            settings_json: settingsRecord,
            sections_json: wrappedSections,
          }
        : {}),
      validation_report: reportRecord,
    })

    let createdPublicationId: string | null = null
    if (input.publish_immediately) {
      const publication = await myshopService.createThemePublications({
        store_id: input.store_id,
        installation_id: current.id,
        publication_number: nextRevision,
        theme_id: release.theme_id,
        theme_version: release.version,
        settings_snapshot: settingsRecord,
        sections_snapshot: wrappedSections,
        validation_report: reportRecord,
        published_by: input.published_by || "admin",
        published_at: new Date(),
      })
      createdPublicationId = publication.id
    }

    const previousState = {
      id: current.id,
      theme_id: current.theme_id,
      theme_version: current.theme_version,
      published_revision: current.published_revision,
      settings_json: current.settings_json,
      draft_settings_json: current.draft_settings_json,
      sections_json: current.sections_json,
      draft_sections_json: current.draft_sections_json,
      validation_report: current.validation_report,
      createdPublicationId,
    }

    await Promise.all([
      invalidateCachePrefix(`mystore:theme:${input.store_id}`),
      bumpCacheNamespaceVersion("admin-stores"),
      ...(input.publish_immediately && store
        ? [
            notifyStorefrontRevalidate({
              storeSlug: store.slug,
              storeId: store.id,
              salesChannelId: store.sales_channel_id,
              themeId: release.theme_id,
              revision: nextRevision,
              reason: "theme.switched",
            }),
          ]
        : []),
    ])
    await enqueueBackgroundJob("theme-snapshots", "theme.switched", {
      store_id: input.store_id,
      theme_id: release.theme_id,
      theme_version: release.version,
      publish_immediately: Boolean(input.publish_immediately),
      publication_id: createdPublicationId,
    })

    return new StepResponse(updated, previousState)
  },
  async (previousState, { container }) => {
    if (!previousState) return
    const myshopService = container.resolve<MyshopModuleService>(MYSHOP_MODULE)
    const { createdPublicationId, ...installationRestore } = previousState
    if (createdPublicationId) {
      await myshopService.deleteThemePublications(createdPublicationId)
    }
    await myshopService.updateThemeInstallations(installationRestore)
  }
)
