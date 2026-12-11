import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ProvisionStoreSchema } from "../../mystore/middlewares"
import {
  GET as getMystoreStores,
  POST as postMystoreStore,
} from "../../mystore/stores/route"

export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  res.setHeader("Deprecation", "true")
  res.setHeader("Link", '</admin/mystore/stores>; rel="successor-version"')
  return getMystoreStores(req, res)
}

export async function POST(
  req: AuthenticatedMedusaRequest<ProvisionStoreSchema>,
  res: MedusaResponse
) {
  res.setHeader("Deprecation", "true")
  res.setHeader("Link", '</admin/mystore/stores>; rel="successor-version"')
  return postMystoreStore(req, res)
}
