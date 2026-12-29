import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { getOrLoadCachedJson } from "../../../../lib/cache"
import { isReservedStoreSlug } from "../../../../lib/tenant-slug"
import { MYSHOP_MODULE } from "../../../../modules/myshop"
import MyshopModuleService from "../../../../modules/myshop/service"

const PUBLIC_STORES_CACHE_KEY = "myshop:store:public-directory"
const PUBLIC_STORES_TTL_SECONDS = 60

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { value: payload, cacheStatus } = await getOrLoadCachedJson(
    PUBLIC_STORES_CACHE_KEY,
    PUBLIC_STORES_TTL_SECONDS,
    async () => {
      const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
      const stores = await myshopService.listMyshopStores(
        { status: "active" },
        {
          select: [
            "id",
            "name",
            "slug",
            "status",
            "default_country_code",
            "created_at",
          ],
          order: { created_at: "ASC" },
          take: 100,
        }
      )

      const publicStores = stores
        .filter((store) => !isReservedStoreSlug(store.slug))
        .map((store) => ({
          id: store.id,
          name: store.name,
          slug: store.slug,
          default_country_code: (store.default_country_code || "ao").toLowerCase(),
        }))

      return {
        stores: publicStores,
        count: publicStores.length,
      }
    }
  )

  res.setHeader(
    "Cache-Control",
    "public, max-age=60, stale-while-revalidate=120"
  )
  res.setHeader("X-Cache", cacheStatus)
  return res.status(200).json(payload)
}
