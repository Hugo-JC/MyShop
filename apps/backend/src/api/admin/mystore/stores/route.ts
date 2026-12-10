import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ProvisionStoreSchema } from "../../myshop/middlewares"
import {
  GET as getAdminStores,
  POST as provisionAdminStore,
} from "../../myshop/stores/route"

export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  return getAdminStores(req, res)
}

export async function POST(
  req: AuthenticatedMedusaRequest<ProvisionStoreSchema>,
  res: MedusaResponse
) {
  return provisionAdminStore(req, res)
}
