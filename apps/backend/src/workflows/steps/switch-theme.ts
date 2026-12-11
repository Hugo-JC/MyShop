import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { invalidateCachePrefix } from "../../lib/cache"
import { enqueueBackgroundJob } from "../../lib/queue"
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
}

export const switchThemeStep = createStep(
  "switch-store-theme",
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

    const release = releases[0]
    const current = installations[0]
    const currentSettings = current.settings_json as unknown as ThemeSettings
    const presetSettings = release.default_settings as unknown as ThemeSettings
    const presetSections = unwrapSections(
      release.default_sections
    ) as SectionInstance[]

    const mergedSettings: ThemeSettings = {
      ...presetSettings,
      brand: currentSettings.brand,
      footer: {
        ...presetSettings.footer,
        show_mindshop_signature: true,
        copyright_owner: currentSettings.brand.store_name,
      },
    }

    const validation = validateMindshopTheme(mergedSettings, presetSections)
    if (!validation.valid) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        validation.report.errors.join(" | ")
      )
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
    }

    const nextRevision = input.publish_immediately
      ? (current.published_revision || 0) + 1
      : current.published_revision

    const settingsRecord = mergedSettings as unknown as Record<string, unknown>
    const wrappedSections = wrapSections(presetSections)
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

    await invalidateCachePrefix(`mystore:theme:${input.store_id}`)
    await enqueueBackgroundJob("theme-snapshots", "theme.switched", {
      store_id: input.store_id,
      theme_id: release.theme_id,
      theme_version: release.version,
      publish_immediately: Boolean(input.publish_immediately),
    })

    return new StepResponse(updated, previousState)
  },
  async (previousState, { container }) => {
    if (!previousState) return
    const myshopService = container.resolve<MyshopModuleService>(MYSHOP_MODULE)
    await myshopService.updateThemeInstallations(previousState)
  }
)
