import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import {
  bumpCacheNamespaceVersion,
  invalidateCachePrefix,
} from "../../lib/cache"
import { enqueueBackgroundJob } from "../../lib/queue"
import { notifyStorefrontRevalidate } from "../../lib/storefront-revalidate"
import { MYSHOP_MODULE } from "../../modules/myshop"
import MyshopModuleService from "../../modules/myshop/service"

type RollbackThemeInput = {
  store_id: string
  publication_id: string
  published_by: string
}

export const rollbackThemeStep = createStep(
  "rollback-theme",
  async (input: RollbackThemeInput, { container }) => {
    const myshopService = container.resolve<MyshopModuleService>(MYSHOP_MODULE)

    const publication = await myshopService
      .retrieveThemePublication(input.publication_id)
      .catch(() => null)

    if (!publication) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Publicacao '${input.publication_id}' nao encontrada`
      )
    }

    if (publication.store_id !== input.store_id) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Publicacao nao pertence a loja autenticada"
      )
    }

    const installations = await myshopService.listThemeInstallations({
      store_id: input.store_id,
    })
    if (installations.length === 0) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Instalacao nao encontrada para a loja '${input.store_id}'`
      )
    }

    const current = installations[0]
    const nextRevision = (current.published_revision || 0) + 1

    const updated = await myshopService.updateThemeInstallations({
      id: current.id,
      theme_id: publication.theme_id,
      theme_version: publication.theme_version,
      published_revision: nextRevision,
      settings_json: publication.settings_snapshot,
      draft_settings_json: publication.settings_snapshot,
      sections_json: publication.sections_snapshot,
      draft_sections_json: publication.sections_snapshot,
      validation_report: publication.validation_report,
    })

    const newPublication = await myshopService.createThemePublications({
      store_id: input.store_id,
      installation_id: current.id,
      publication_number: nextRevision,
      theme_id: publication.theme_id,
      theme_version: publication.theme_version,
      settings_snapshot: publication.settings_snapshot,
      sections_snapshot: publication.sections_snapshot,
      validation_report: publication.validation_report,
      published_by: input.published_by,
      published_at: new Date(),
    })

    const store = await myshopService
      .retrieveMyshopStore(input.store_id)
      .catch(() => null)

    await Promise.all([
      invalidateCachePrefix(`mystore:theme:${input.store_id}`),
      bumpCacheNamespaceVersion("admin-stores"),
      ...(store
        ? [
            notifyStorefrontRevalidate({
              storeSlug: store.slug,
              storeId: store.id,
              salesChannelId: store.sales_channel_id,
              themeId: publication.theme_id,
              revision: nextRevision,
              reason: "theme.rolled_back",
            }),
          ]
        : []),
    ])
    await enqueueBackgroundJob("theme-snapshots", "theme.rolled_back", {
      store_id: input.store_id,
      restored_publication_id: input.publication_id,
      new_publication_id: newPublication.id,
      revision: nextRevision,
    })

    return new StepResponse(
      { installation: updated, publication: newPublication },
      {
        installationId: current.id,
        publicationId: newPublication.id,
        previousRevision: current.published_revision,
        previousSettings: current.settings_json,
        previousDraftSettings: current.draft_settings_json,
        previousSections: current.sections_json,
        previousDraftSections: current.draft_sections_json,
        previousValidationReport: current.validation_report,
        previousThemeId: current.theme_id,
        previousThemeVersion: current.theme_version,
      }
    )
  },
  async (rollbackData, { container }) => {
    if (!rollbackData) return
    const myshopService = container.resolve<MyshopModuleService>(MYSHOP_MODULE)
    await myshopService.deleteThemePublications(rollbackData.publicationId)
    await myshopService.updateThemeInstallations({
      id: rollbackData.installationId,
      theme_id: rollbackData.previousThemeId,
      theme_version: rollbackData.previousThemeVersion,
      published_revision: rollbackData.previousRevision,
      settings_json: rollbackData.previousSettings,
      draft_settings_json: rollbackData.previousDraftSettings,
      sections_json: rollbackData.previousSections,
      draft_sections_json: rollbackData.previousDraftSections,
      validation_report: rollbackData.previousValidationReport,
    })
  }
)
