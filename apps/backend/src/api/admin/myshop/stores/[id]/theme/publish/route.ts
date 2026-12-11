import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { POST as postMystorePublish } from "../../../../../mystore/stores/[id]/theme/publish/route"

export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  res.setHeader("Deprecation", "true")
  return postMystorePublish(req, res)
}
