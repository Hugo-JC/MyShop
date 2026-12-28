import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { publishStoreEvent } from "../../../../../../../lib/realtime-events"
import switchStoreThemeWorkflow from "../../../../../../../workflows/switch-store-theme"
import { SwitchThemeSchema } from "../../../../middlewares"

export async function POST(
  req: AuthenticatedMedusaRequest<SwitchThemeSchema>,
  res: MedusaResponse
) {
  const { id } = req.params
  const { theme_id, theme_version, publish_immediately } = req.validatedBody
  const actorId = req.auth_context?.actor_id || "admin"

  const { result } = await switchStoreThemeWorkflow(req.scope).run({
    input: {
      store_id: id,
      theme_id,
      theme_version,
      publish_immediately,
      published_by: actorId,
    },
  })

  if (publish_immediately) {
    publishStoreEvent({
      storeId: id,
      type: "theme.published",
      entityId: theme_id,
    })
  }

  return res.status(200).json(result)
}
