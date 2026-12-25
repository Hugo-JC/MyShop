import { MedusaContainer } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { MYSHOP_MODULE } from "../modules/myshop"
import MyshopModuleService from "../modules/myshop/service"
import { invalidateStoreCaches } from "../lib/store-sync"
import {
  refreshThemePalette,
  THEME_PALETTE_REFRESH,
} from "../lib/theme-palette-refresh"

/**
 * Runs once on `medusa db:migrate`. Moves existing stores of the built-in
 * themes to the new palettes, keeping every colour the merchant customised.
 */
export default async function refreshThemePalettes({
  container,
}: {
  container: MedusaContainer
}) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const myshopService = container.resolve<MyshopModuleService>(MYSHOP_MODULE)

  const installations = await myshopService.listThemeInstallations(
    { theme_id: Object.keys(THEME_PALETTE_REFRESH) },
    { take: 10_000 }
  )

  let updated = 0
  for (const inst of installations) {
    const live = refreshThemePalette(
      inst.theme_id,
      inst.settings_json as Record<string, unknown> | null
    )
    const draft = refreshThemePalette(
      inst.theme_id,
      inst.draft_settings_json as Record<string, unknown> | null
    )
    if (live.changed.length === 0 && draft.changed.length === 0) continue

    await myshopService.updateThemeInstallations({
      id: inst.id,
      ...(live.changed.length ? { settings_json: live.settings } : {}),
      ...(draft.changed.length ? { draft_settings_json: draft.settings } : {}),
    } as never)
    updated += 1
    await invalidateStoreCaches(inst.store_id, undefined, "theme.palette-refresh").catch(
      () => {}
    )
  }

  logger.info(
    `[refresh-theme-palettes] ${updated} de ${installations.length} instalação(ões) atualizadas para as novas paletas.`
  )
}
