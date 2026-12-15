import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import updateStoreStatusWorkflow from "../../../../../../workflows/update-store-status"
import { UpdateStoreStatusSchema } from "../../../middlewares"

export async function POST(
  req: AuthenticatedMedusaRequest<UpdateStoreStatusSchema>,
  res: MedusaResponse
) {
  const { id } = req.params
  const { status } = req.validatedBody

  const { result } = await updateStoreStatusWorkflow(req.scope).run({
    input: {
      store_id: id,
      status,
    },
  })

  return res.status(200).json(result)
}
