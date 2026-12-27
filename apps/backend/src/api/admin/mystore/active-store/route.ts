import type {
  AuthenticatedMedusaRequest,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import {
  getAdminStoreContext,
  saveActiveStoreForUser,
} from "../../../../lib/admin-tenant-scope"
import { getAdminActorId } from "../../../../lib/store-ownership"
import type { SetActiveStoreSchema } from "../middlewares"

/** The store the core admin pages (products, orders…) are scoped to. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const ctx = await getAdminStoreContext(req)
  if (!ctx) return res.status(401).json({ message: "Sessão inválida." })
  return res.status(200).json({ store: ctx.store })
}

export async function POST(
  req: AuthenticatedMedusaRequest<SetActiveStoreSchema>,
  res: MedusaResponse
) {
  const userId = getAdminActorId(req)
  if (!userId) return res.status(401).json({ message: "Sessão inválida." })

  const saved = await saveActiveStoreForUser(req, userId, req.validatedBody.store_id)
  if (!saved) {
    return res
      .status(404)
      .json({ type: "not_found", message: "Loja nao encontrada." })
  }

  const ctx = await getAdminStoreContext(req)
  return res.status(200).json({ store: ctx?.store ?? null })
}
