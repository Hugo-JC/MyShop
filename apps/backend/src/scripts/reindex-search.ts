/**
 * Rebuilds the search indexes into a fresh version and swaps it in once seeded.
 *
 *   pnpm --filter @dtc/backend run search:reindex
 *
 * Use when the search index is out of sync with its definition or when the
 * active version points at a physical index the provider no longer has (e.g.
 * "The postgres search provider has no index product_v4"). The active version
 * keeps serving reads until the new one is ready.
 */
import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"

type ReindexableSearchService = {
  reindex: (input?: { index?: string | string[] }) => Promise<{
    job_id: string
    indexes: string[]
  }>
}

export default async function reindexSearch({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const search = container.resolve<ReindexableSearchService>(Modules.SEARCH)

  const result = await search.reindex({ index: "product" })

  logger.info(
    `[Search] Reindex completed for ${result.indexes.join(", ")} (job ${result.job_id})`
  )
}
