import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MYSHOP_MODULE } from "../../../../modules/myshop"
import MyshopModuleService from "../../../../modules/myshop/service"
import provisionMyshopStoreWorkflow from "../../../../workflows/provision-myshop-store"
import { ProvisionStoreSchema } from "../middlewares"

export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)

  const [stores, installations, publications] = await Promise.all([
    myshopService.listMyshopStores(),
    myshopService.listThemeInstallations(),
    myshopService.listThemePublications(
      {},
      { order: { publication_number: "DESC" } }
    ),
  ])

  const enriched = stores.map((store) => ({
    ...store,
    installation:
      installations.find((inst) => inst.store_id === store.id) ?? null,
    publications: publications.filter((pub) => pub.store_id === store.id),
  }))

  return res.status(200).json({
    stores: enriched,
    count: enriched.length,
  })
}

export async function POST(
  req: AuthenticatedMedusaRequest<ProvisionStoreSchema>,
  res: MedusaResponse
) {
  const { result } = await provisionMyshopStoreWorkflow(req.scope).run({
    input: req.validatedBody,
  })

  return res.status(200).json(result)
}
