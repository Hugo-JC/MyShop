import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { MYSHOP_MODULE } from "../../../../../modules/myshop"
import MyshopModuleService from "../../../../../modules/myshop/service"

const DETAIL_PUBLICATION_FIELDS = [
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
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const storeId = req.params.id

  const store = await myshopService
    .retrieveMyshopStore(storeId)
    .catch(() => null)

  if (!store) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Loja '${storeId}' nao encontrada`
    )
  }

  const [installations, publications, domains] = await Promise.all([
    myshopService.listThemeInstallations({ store_id: store.id }, { take: 1 }),
    myshopService.listThemePublications(
      { store_id: store.id },
      {
        select: DETAIL_PUBLICATION_FIELDS,
        order: { publication_number: "DESC" },
        take: 10,
      }
    ),
    myshopService.listStoreDomains({ store_id: store.id }),
  ])

  return res.status(200).json({
    store: {
      ...store,
      installation: installations[0] ?? null,
      publications,
      domains,
    },
  })
}
