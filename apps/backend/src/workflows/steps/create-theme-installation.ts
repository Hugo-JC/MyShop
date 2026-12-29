import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import {
  bumpCacheNamespaceVersion,
  invalidateCachePrefix,
} from "../../lib/cache"
import { enqueueBackgroundJob } from "../../lib/queue"
import {
  DEFAULT_SECTIONS,
  SectionInstance,
  ThemeSettings,
  unwrapSections,
  validateMindshopTheme,
  wrapSections,
} from "../../lib/theme-guardrails"
import { MYSHOP_MODULE } from "../../modules/myshop"
import MyshopModuleService from "../../modules/myshop/service"

type CreateThemeInstallationInput = {
  store_id: string
  store_name: string
  theme_id: string
  theme_version: string
  tagline?: string
}

type CreateInstallationCompensation = {
  installationId: string
  publicationId: string
}

export const createThemeInstallationStep = createStep(
  "create-theme-installation",
  async (input: CreateThemeInstallationInput, { container }) => {
    const myshopService = container.resolve<MyshopModuleService>(MYSHOP_MODULE)

    const releases = await myshopService.listThemeReleases({
      theme_id: input.theme_id,
      version: input.theme_version,
      release_status: "published",
    })

    if (releases.length === 0) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Tema '${input.theme_id}@${input.theme_version}' nao encontrado ou nao publicado no Registry`
      )
    }

    const release = releases[0]
    const baseSettings = release.default_settings as unknown as ThemeSettings

    const initialSettings: ThemeSettings = {
      ...baseSettings,
      brand: {
        ...baseSettings.brand,
        store_name: input.store_name,
        ...(input.tagline?.trim() ? { tagline: input.tagline.trim() } : {}),
      },
      footer: {
        ...baseSettings.footer,
        show_mindshop_signature: true,
        copyright_owner: input.store_name,
      },
    }

    const baseSections =
      (unwrapSections(release.default_sections) as SectionInstance[]) ||
      DEFAULT_SECTIONS

    const validation = validateMindshopTheme(initialSettings, baseSections)
    if (!validation.valid || !validation.settings || !validation.sections) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        validation.report.errors.join(" | ")
      )
    }

    const settingsRecord = validation.settings as unknown as Record<
      string,
      unknown
    >
    const wrappedSections = wrapSections(validation.sections)
    const reportRecord = validation.report as unknown as Record<string, unknown>

    const installation = await myshopService.createThemeInstallations({
      store_id: input.store_id,
      theme_id: release.theme_id,
      theme_version: release.version,
      status: "active",
      schema_version: "1.0.0",
      published_revision: 1,
      settings_json: settingsRecord,
      draft_settings_json: settingsRecord,
      sections_json: wrappedSections,
      draft_sections_json: wrappedSections,
      validation_report: reportRecord,
    })

    const publication = await myshopService.createThemePublications({
      store_id: input.store_id,
      installation_id: installation.id,
      publication_number: 1,
      theme_id: release.theme_id,
      theme_version: release.version,
      settings_snapshot: settingsRecord,
      sections_snapshot: wrappedSections,
      validation_report: reportRecord,
      published_by: "system",
      published_at: new Date(),
    })

    await Promise.all([
      invalidateCachePrefix(`mystore:theme:${input.store_id}`),
      bumpCacheNamespaceVersion("admin-stores"),
    ])
    await enqueueBackgroundJob("theme-snapshots", "theme.provisioned", {
      store_id: input.store_id,
      publication_id: publication.id,
      theme_id: release.theme_id,
      theme_version: release.version,
    })

    const compensation: CreateInstallationCompensation = {
      installationId: installation.id,
      publicationId: publication.id,
    }
    return new StepResponse(installation, compensation)
  },
  async (compensation, { container }) => {
    if (!compensation) return
    const myshopService = container.resolve<MyshopModuleService>(MYSHOP_MODULE)
    await myshopService.deleteThemePublications(compensation.publicationId)
    await myshopService.deleteThemeInstallations(compensation.installationId)
    await bumpCacheNamespaceVersion("admin-stores")
  }
)
