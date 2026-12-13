import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { clampPagination } from "../../../../../../lib/catalog-cache"
import { MYSHOP_MODULE } from "../../../../../../modules/myshop"
import MyshopModuleService from "../../../../../../modules/myshop/service"
import { ListStorePublicationsQuerySchema } from "../../../middlewares"

const LIGHT_PUBLICATION_FIELDS = [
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
  req: AuthenticatedMedusaRequest<unknown, ListStorePublicationsQuerySchema>,
  res: MedusaResponse
) {
  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const storeId = req.params.id
  const query = req.validatedQuery || {}
  const { limit, offset } = clampPagination(query.limit, query.offset, 50, 20)
  const includeSnapshots = query.include_snapshots === "true"

  const store = await myshopService
    .retrieveMyshopStore(storeId)
    .catch(() => null)
  if (!store) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Loja '${storeId}' nao encontrada`
    )
  }

  const [publications, count] =
    await myshopService.listAndCountThemePublications(
      { store_id: store.id },
      {
        ...(includeSnapshots ? {} : { select: LIGHT_PUBLICATION_FIELDS }),
        order: { publication_number: "DESC" },
        take: limit,
        skip: offset,
      }
    )

  return res.status(200).json({
    publications,
    count,
    limit,
    offset,
  })
}
