import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import {
  bumpCacheNamespaceVersion,
  invalidateCachePrefix,
} from "../../lib/cache"
import {
  SectionInstance,
  ThemeSettings,
  ThemeValidationReport,
  wrapSections,
} from "../../lib/theme-guardrails"
import { MYSHOP_MODULE } from "../../modules/myshop"
import MyshopModuleService from "../../modules/myshop/service"

type SaveThemeDraftInput = {
  store_id: string
  settings: ThemeSettings
  sections: SectionInstance[]
  report: ThemeValidationReport
}

export const saveThemeDraftStep = createStep(
  "save-theme-draft",
  async (input: SaveThemeDraftInput, { container }) => {
    const myshopService = container.resolve<MyshopModuleService>(MYSHOP_MODULE)

    const installations = await myshopService.listThemeInstallations({
      store_id: input.store_id,
    })

    if (installations.length === 0) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Instalacao de tema nao encontrada para a loja '${input.store_id}'`
      )
    }

    const current = installations[0]
    const previousDraft = {
      id: current.id,
      draft_settings_json: current.draft_settings_json,
      draft_sections_json: current.draft_sections_json,
      validation_report: current.validation_report,
    }

    const updated = await myshopService.updateThemeInstallations({
      id: current.id,
      draft_settings_json:
        input.settings as unknown as Record<string, unknown>,
      draft_sections_json: wrapSections(input.sections),
      validation_report:
        input.report as unknown as Record<string, unknown>,
    })

    await Promise.all([
      invalidateCachePrefix(`mystore:theme:${input.store_id}`),
      bumpCacheNamespaceVersion("admin-stores"),
    ])

    return new StepResponse(updated, previousDraft)
  },
  async (previousDraft, { container }) => {
    if (!previousDraft) return
    const myshopService = container.resolve<MyshopModuleService>(MYSHOP_MODULE)
    await myshopService.updateThemeInstallations(previousDraft)
  }
)
