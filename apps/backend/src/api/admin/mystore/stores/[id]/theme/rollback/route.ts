import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { RollbackThemeSchema } from "../../../../../myshop/middlewares"
import { POST as postRollback } from "../../../../../myshop/stores/[id]/theme/rollback/route"

export async function POST(
  req: AuthenticatedMedusaRequest<RollbackThemeSchema>,
  res: MedusaResponse
) {
  return postRollback(req, res)
}
