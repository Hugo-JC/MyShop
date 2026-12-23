import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import {
  bumpCacheNamespaceVersion,
  invalidateCachePrefix,
} from "../../lib/cache"
import { enqueueBackgroundJob } from "../../lib/queue"
import { notifyStorefrontRevalidate } from "../../lib/storefront-revalidate"
import { validateMindshopTheme, wrapSections } from "../../lib/theme-guardrails"
import { MYSHOP_MODULE } from "../../modules/myshop"
import MyshopModuleService from "../../modules/myshop/service"

type PublishThemeInput = {
  store_id: string
  published_by: string
  expected_revision?: number
}

export const publishThemeStep = createStep(
  "publish-theme",
  async (input: PublishThemeInput, { container }) => {
    const myshopService = container.resolve<MyshopModuleService>(MYSHOP_MODULE)

    const store = await myshopService
      .retrieveMyshopStore(input.store_id)
      .catch(() => null)
    if (!store) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Loja '${input.store_id}' nao encontrada`
      )
    }
    if (store.status !== "active") {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        `Loja '${input.store_id}' esta suspensa e nao pode publicar alteracoes`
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

    const current = installations[0]
    if (
      typeof input.expected_revision === "number" &&
      (current.published_revision || 0) !== input.expected_revision
    ) {
      throw new MedusaError(
        MedusaError.Types.CONFLICT,
        `Conflito de revisao: esperado ${input.expected_revision}, mas a revisao atual e ${current.published_revision || 0}.`
      )
    }
    const validation = validateMindshopTheme(
      current.draft_settings_json,
      current.draft_sections_json
    )

    if (!validation.valid || !validation.settings || !validation.sections) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Publicacao bloqueada: ${validation.report.errors.join(" | ")}`
      )
    }

    const nextRevision = (current.published_revision || 0) + 1
    const previousState = {
      installationId: current.id,
      published_revision: current.published_revision,
      settings_json: current.settings_json,
      sections_json: current.sections_json,
      validation_report: current.validation_report,
    }

    const wrappedSections = wrapSections(validation.sections)
    const settingsRecord = validation.settings as unknown as Record<string, unknown>
    const reportRecord = validation.report as unknown as Record<string, unknown>

    const updated = await myshopService.updateThemeInstallations({
      id: current.id,
      published_revision: nextRevision,
      settings_json: settingsRecord,
      sections_json: wrappedSections,
      validation_report: reportRecord,
    })

    const publication = await myshopService.createThemePublications({
      store_id: input.store_id,
      installation_id: current.id,
      publication_number: nextRevision,
      theme_id: current.theme_id,
      theme_version: current.theme_version,
      settings_snapshot: settingsRecord,
      sections_snapshot: wrappedSections,
      validation_report: reportRecord,
      published_by: input.published_by,
      published_at: new Date(),
    })

    await Promise.all([
      invalidateCachePrefix(`mystore:theme:${input.store_id}`),
      bumpCacheNamespaceVersion("admin-stores"),
      notifyStorefrontRevalidate({
        storeSlug: store.slug,
        storeId: store.id,
        salesChannelId: store.sales_channel_id,
        themeId: current.theme_id,
        revision: nextRevision,
        reason: "theme.published",
      }),
    ])
    await enqueueBackgroundJob("theme-snapshots", "theme.published", {
      store_id: input.store_id,
      publication_id: publication.id,
      revision: nextRevision,
      theme_id: current.theme_id,
    })

    return new StepResponse(
      { installation: updated, publication },
      { ...previousState, publicationId: publication.id }
    )
  },
  async (rollbackData, { container }) => {
    if (!rollbackData) return
    const myshopService = container.resolve<MyshopModuleService>(MYSHOP_MODULE)
    await myshopService.deleteThemePublications(rollbackData.publicationId)
    await myshopService.updateThemeInstallations({
      id: rollbackData.installationId,
      published_revision: rollbackData.published_revision,
      settings_json: rollbackData.settings_json,
      sections_json: rollbackData.sections_json,
      validation_report: rollbackData.validation_report,
    })
  }
)
