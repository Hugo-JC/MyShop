import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { bumpCacheNamespaceVersion } from "../../../../../../lib/cache"
import { enqueueBackgroundJob } from "../../../../../../lib/queue"

export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const eventBus = req.scope.resolve(Modules.EVENT_BUS)

  const { data: products } = await query.graph({
    entity: "product",
    fields: ["id"],
    pagination: { take: 500 },
  })

  const ids = (products ?? [])
    .map((p: { id?: string }) => p.id)
    .filter((id): id is string => Boolean(id))

  if (ids.length > 0) {
    await eventBus.emit(
      ids.map((id) => ({
        name: "product.updated",
        data: { id },
      }))
    )
  }

  const catalogVersion = await bumpCacheNamespaceVersion("catalog")
  await enqueueBackgroundJob("theme-snapshots", "search-reindex", {
    indexedProducts: ids.length,
    catalogVersion,
  })

  return res.status(200).json({
    ok: true,
    indexed_products: ids.length,
    catalog_version: catalogVersion,
  })
}
