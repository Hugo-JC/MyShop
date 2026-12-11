import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { SwitchThemeSchema } from "../../../../../mystore/middlewares"
import { POST as postMystoreSwitch } from "../../../../../mystore/stores/[id]/theme/switch/route"

export async function POST(
  req: AuthenticatedMedusaRequest<SwitchThemeSchema>,
  res: MedusaResponse
) {
  res.setHeader("Deprecation", "true")
  return postMystoreSwitch(req, res)
}
