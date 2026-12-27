import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { bumpCacheNamespaceVersion } from "../lib/cache"
import { dispatchDurableJob } from "../lib/trigger-jobs"

const RECONCILE_WINDOW_MS = 20 * 60 * 1000

export default async function reconcileCatalogCacheAndSearchJob(
  container: MedusaContainer
) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  try {
    const now = new Date()
    const windowStart = new Date(now.getTime() - RECONCILE_WINDOW_MS)

    const [startingLists, endingLists] = await Promise.all([
      query.graph({
        entity: "price_list",
        fields: ["id", "starts_at"],
        filters: {
          starts_at: {
            $gte: windowStart,
            $lte: now,
          },
        },
      }),
      query.graph({
        entity: "price_list",
        fields: ["id", "ends_at"],
        filters: {
          ends_at: {
            $gte: windowStart,
            $lte: now,
          },
        },
      }),
    ])

    const crossedCount =
      (startingLists.data?.length ?? 0) + (endingLists.data?.length ?? 0)

    if (crossedCount > 0) {
      const nextVersion = await bumpCacheNamespaceVersion("catalog")
      const dispatchResult = await dispatchDurableJob(
        "catalog-search-reconcile",
        {
          crossedCount,
          windowStart: windowStart.toISOString(),
          windowEnd: now.toISOString(),
        },
        {
          idempotencyKey: `catalog-reconcile:${windowStart.toISOString()}:${crossedCount}`,
        }
      )
      logger.info(
        `Catalog cache reconciled after ${crossedCount} price list window transitions (catalog v${nextVersion}, job driver=${dispatchResult.driver})`
      )
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    logger.warn(`Catalog reconciliation skipped: ${message}`)
  }
}

export const config = {
  name: "reconcile-catalog-cache-and-search",
  schedule: "*/15 * * * *",
}
