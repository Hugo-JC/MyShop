import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { SwitchThemeSchema } from "../../../../../myshop/middlewares"
import { POST as postSwitch } from "../../../../../myshop/stores/[id]/theme/switch/route"

export async function POST(
  req: AuthenticatedMedusaRequest<SwitchThemeSchema>,
  res: MedusaResponse
) {
  return postSwitch(req, res)
}
