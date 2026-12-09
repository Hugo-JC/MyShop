import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import {
  DEFAULT_SECTIONS,
  SectionInstance,
  SKY_BLUE_DEFAULT_SETTINGS,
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

    const baseSettings =
      (releases[0]?.default_settings as unknown as ThemeSettings) ||
      SKY_BLUE_DEFAULT_SETTINGS

    const initialSettings: ThemeSettings = {
      ...baseSettings,
      brand: {
        ...baseSettings.brand,
        store_name: input.store_name,
      },
      footer: {
        ...baseSettings.footer,
        show_mindshop_signature: true,
        copyright_owner: input.store_name,
      },
    }

    const baseSections =
      (unwrapSections(releases[0]?.default_sections) as SectionInstance[]) ||
      DEFAULT_SECTIONS

    const validation = validateMindshopTheme(initialSettings, baseSections)
    if (!validation.valid) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        validation.report.errors.join(" | ")
      )
    }

    const installation = await myshopService.createThemeInstallations({
      store_id: input.store_id,
      theme_id: input.theme_id,
      theme_version: input.theme_version,
      status: "active",
      schema_version: "1.0.0",
      published_revision: 1,
      settings_json:
        initialSettings as unknown as Record<string, unknown>,
      draft_settings_json:
        initialSettings as unknown as Record<string, unknown>,
      sections_json: wrapSections(baseSections),
      draft_sections_json: wrapSections(baseSections),
      validation_report:
        validation.report as unknown as Record<string, unknown>,
    })

    return new StepResponse(installation, installation.id)
  },
  async (installationId, { container }) => {
    if (!installationId) return
    const myshopService = container.resolve<MyshopModuleService>(MYSHOP_MODULE)
    await myshopService.deleteThemeInstallations(installationId)
  }
)
