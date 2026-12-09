import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import updateThemeDraftWorkflow from "../../../../../../../workflows/update-theme-draft"
import { UpdateDraftSchema } from "../../../../middlewares"

export async function POST(
  req: AuthenticatedMedusaRequest<UpdateDraftSchema>,
  res: MedusaResponse
) {
  const { id } = req.params
  const { settings, sections } = req.validatedBody

  const { result } = await updateThemeDraftWorkflow(req.scope).run({
    input: {
      store_id: id,
      settings,
      sections,
    },
  })

  return res.status(200).json(result)
}
