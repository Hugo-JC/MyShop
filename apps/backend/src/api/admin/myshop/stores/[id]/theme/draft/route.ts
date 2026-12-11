import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { UpdateDraftSchema } from "../../../../../mystore/middlewares"
import { POST as postMystoreDraft } from "../../../../../mystore/stores/[id]/theme/draft/route"

export async function POST(
  req: AuthenticatedMedusaRequest<UpdateDraftSchema>,
  res: MedusaResponse
) {
  res.setHeader("Deprecation", "true")
  return postMystoreDraft(req, res)
}
