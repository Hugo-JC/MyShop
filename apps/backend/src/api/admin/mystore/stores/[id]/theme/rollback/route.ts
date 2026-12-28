import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { publishStoreEvent } from "../../../../../../../lib/realtime-events"
import rollbackThemeWorkflow from "../../../../../../../workflows/rollback-theme"
import { RollbackThemeSchema } from "../../../../middlewares"

export async function POST(
  req: AuthenticatedMedusaRequest<RollbackThemeSchema>,
  res: MedusaResponse
) {
  const { id } = req.params
  const { publication_id } = req.validatedBody
  const actorId = req.auth_context?.actor_id || "admin"

  const { result } = await rollbackThemeWorkflow(req.scope).run({
    input: {
      store_id: id,
      publication_id,
      published_by: actorId,
    },
  })

  publishStoreEvent({
    storeId: id,
    type: "theme.published",
    entityId: publication_id,
  })

  return res.status(200).json(result)
}
