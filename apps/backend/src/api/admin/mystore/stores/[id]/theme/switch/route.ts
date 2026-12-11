import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import switchStoreThemeWorkflow from "../../../../../../../workflows/switch-store-theme"
import { SwitchThemeSchema } from "../../../../middlewares"

export async function POST(
  req: AuthenticatedMedusaRequest<SwitchThemeSchema>,
  res: MedusaResponse
) {
  const { id } = req.params
  const { theme_id, theme_version, publish_immediately } = req.validatedBody

  const { result } = await switchStoreThemeWorkflow(req.scope).run({
    input: {
      store_id: id,
      theme_id,
      theme_version,
      publish_immediately,
    },
  })

  return res.status(200).json(result)
}
