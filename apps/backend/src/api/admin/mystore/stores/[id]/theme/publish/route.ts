import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { POST as postPublish } from "../../../../../myshop/stores/[id]/theme/publish/route"

export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  return postPublish(req, res)
}
