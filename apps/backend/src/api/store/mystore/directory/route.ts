import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { getCachedJson, setCachedJson } from "../../../../lib/cache"
import { computeWeakEtag, matchesIfNoneMatch } from "../../../../lib/cache-headers"
import {
  TENANT_DIRECTORY_CACHE_KEY,
  TENANT_DIRECTORY_CACHE_TTL_SECONDS,
  buildPublicDirectory,
  type PublicDirectoryPayload,
} from "../../../../lib/store-directory"
import { MYSHOP_MODULE } from "../../../../modules/myshop"
import MyshopModuleService from "../../../../modules/myshop/service"

const DIRECTORY_CACHE_CONTROL = "public, s-maxage=60, stale-while-revalidate=120"

async function loadDirectory(
  myshopService: MyshopModuleService
): Promise<PublicDirectoryPayload> {
  const cached = await getCachedJson<PublicDirectoryPayload>(
    TENANT_DIRECTORY_CACHE_KEY
  )
  if (cached) {
    return cached
  }

  const stores = await myshopService.listMyshopStores(
    { status: "active" },
    {
      select: ["id", "slug", "default_country_code"],
      order: { created_at: "ASC" },
      take: 1000,
    }
  )

  const payload = buildPublicDirectory(stores)
  await setCachedJson(
    TENANT_DIRECTORY_CACHE_KEY,
    payload,
    TENANT_DIRECTORY_CACHE_TTL_SECONDS
  )
  return payload
}

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const payload = await loadDirectory(myshopService)

  const etag = computeWeakEtag(
    payload.stores.map(
      (store) => `${store.slug}:${store.default_country_code}`
    )
  )

  res.setHeader("Cache-Control", DIRECTORY_CACHE_CONTROL)
  res.setHeader("ETag", etag)

  if (matchesIfNoneMatch(req.headers["if-none-match"], etag)) {
    return res.status(304).end()
  }

  return res.status(200).json(payload)
}
