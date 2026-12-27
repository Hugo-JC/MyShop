import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import {
  getCachedJson,
  getCacheNamespaceVersion,
  setCachedJson,
} from "../../../../lib/cache"
import { clampPagination } from "../../../../lib/catalog-cache"
import { getAdminActorId } from "../../../../lib/store-ownership"
import { MYSHOP_MODULE } from "../../../../modules/myshop"
import MyshopModuleService from "../../../../modules/myshop/service"
import provisionMyshopStoreWorkflow from "../../../../workflows/provision-myshop-store"
import { updateMyshopStoreMutationWorkflow } from "../../../../workflows/mcp-mutations"
import { ListStoresQuerySchema, ProvisionStoreSchema } from "../middlewares"

const ADMIN_STORES_CACHE_TTL_SECONDS = 30
const DEFAULT_PUBLICATIONS_LIMIT = 5
const PUBLICATION_SUMMARY_FIELDS = [
  "id",
  "store_id",
  "installation_id",
  "publication_number",
  "theme_id",
  "theme_version",
  "published_by",
  "published_at",
]

export async function GET(
  req: AuthenticatedMedusaRequest<unknown, ListStoresQuerySchema>,
  res: MedusaResponse
) {
  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const query = req.validatedQuery || {}
  const { status, slug } = query
  const { limit, offset } = clampPagination(query.limit, query.offset, 100, 20)
  const publicationsLimit =
    typeof query.publications_limit === "number"
      ? Math.min(Math.max(Math.trunc(query.publications_limit), 0), 20)
      : DEFAULT_PUBLICATIONS_LIMIT
  const includeInstallation = query.include_installation !== "false"

  const normalizedSlug = slug ? slug.toLowerCase() : null
  const ownerUserId = getAdminActorId(req)
  if (!ownerUserId) {
    return res.status(401).json({ message: "Sessão inválida." })
  }
  const cacheVersion = await getCacheNamespaceVersion("admin-stores")
  const cacheKey = [
    "mystore:admin:stores",
    `v${cacheVersion}`,
    `owner:${ownerUserId}`,
    status ?? "all",
    normalizedSlug ?? "all",
    String(limit),
    String(offset),
    String(publicationsLimit),
    String(includeInstallation),
  ].join(":")

  const cached = await getCachedJson<{
    stores: unknown[]
    count: number
    limit: number
    offset: number
  }>(cacheKey)
  if (cached) {
    res.setHeader("X-Cache", "HIT")
    return res.status(200).json(cached)
  }

  const storeFilters: Record<string, string> = { owner_user_id: ownerUserId }
  if (status) {
    storeFilters.status = status
  }
  if (normalizedSlug) {
    storeFilters.slug = normalizedSlug
  }

  const [stores, count] = await myshopService.listAndCountMyshopStores(
    storeFilters,
    {
      order: { created_at: "DESC" },
      take: limit,
      skip: offset,
    }
  )

  const storeIds = stores.map((store) => store.id)
  if (storeIds.length === 0) {
    const emptyPayload = {
      stores: [],
      count,
      limit,
      offset,
    }
    await setCachedJson(cacheKey, emptyPayload, ADMIN_STORES_CACHE_TTL_SECONDS)
    res.setHeader("X-Cache", "MISS")
    return res.status(200).json(emptyPayload)
  }

  const [installations, publicationGroups] = await Promise.all([
    includeInstallation
      ? myshopService.listThemeInstallations({ store_id: storeIds })
      : Promise.resolve([]),
    publicationsLimit > 0
      ? Promise.all(
          storeIds.map(async (storeId) => {
            const pubs = await myshopService.listThemePublications(
              { store_id: storeId },
              {
                select: PUBLICATION_SUMMARY_FIELDS,
                order: { publication_number: "DESC" },
                take: publicationsLimit,
              }
            )
            return [storeId, pubs] as const
          })
        )
      : Promise.resolve([] as const),
  ])

  const installationByStoreId = new Map(
    installations.map((inst) => [inst.store_id, inst])
  )
  const publicationsByStoreId = new Map(publicationGroups)

  const enriched = stores.map((store) => ({
    ...store,
    installation: includeInstallation
      ? (installationByStoreId.get(store.id) ?? null)
      : null,
    publications: publicationsByStoreId.get(store.id) ?? [],
  }))

  const payload = {
    stores: enriched,
    count,
    limit,
    offset,
  }

  await setCachedJson(cacheKey, payload, ADMIN_STORES_CACHE_TTL_SECONDS)
  res.setHeader("X-Cache", "MISS")
  return res.status(200).json(payload)
}

export async function POST(
  req: AuthenticatedMedusaRequest<ProvisionStoreSchema>,
  res: MedusaResponse
) {
  const ownerUserId = getAdminActorId(req)
  if (!ownerUserId) {
    return res.status(401).json({ message: "Sessão inválida." })
  }

  const { result } = await provisionMyshopStoreWorkflow(req.scope).run({
    input: req.validatedBody,
  })

  const created = (result as { store?: { id?: string } })?.store
  if (created?.id) {
    const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
    await updateMyshopStoreMutationWorkflow(req.scope).run({
      input: {
        id: created.id,
        owner_user_id: ownerUserId,
      },
    })
    ;(created as Record<string, unknown>).owner_user_id = ownerUserId
  }

  return res.status(200).json(result)
}
