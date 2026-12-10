import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { UpdateDraftSchema } from "../../../../../myshop/middlewares"
import { POST as postDraft } from "../../../../../myshop/stores/[id]/theme/draft/route"

export async function POST(
  req: AuthenticatedMedusaRequest<UpdateDraftSchema>,
  res: MedusaResponse
) {
  return postDraft(req, res)
}
