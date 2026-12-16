import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { syncAllStoresWithMedusa } from "../../../../../lib/store-sync"

export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const summary = await syncAllStoresWithMedusa(req.scope)
  return res.status(200).json(summary)
}
