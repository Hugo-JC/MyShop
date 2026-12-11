import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { RollbackThemeSchema } from "../../../../../mystore/middlewares"
import { POST as postMystoreRollback } from "../../../../../mystore/stores/[id]/theme/rollback/route"

export async function POST(
  req: AuthenticatedMedusaRequest<RollbackThemeSchema>,
  res: MedusaResponse
) {
  res.setHeader("Deprecation", "true")
  return postMystoreRollback(req, res)
}
