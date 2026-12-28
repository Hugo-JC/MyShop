import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { publishStoreEvent } from "../../../../../../../lib/realtime-events"
import publishThemeWorkflow from "../../../../../../../workflows/publish-theme"

export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const { id } = req.params
  const actorId = req.auth_context?.actor_id || "admin"

  const { result } = await publishThemeWorkflow(req.scope).run({
    input: {
      store_id: id,
      published_by: actorId,
    },
  })

  publishStoreEvent({
    storeId: id,
    type: "theme.published",
    entityId: (result as { id?: string } | undefined)?.id,
  })

  return res.status(200).json(result)
}
