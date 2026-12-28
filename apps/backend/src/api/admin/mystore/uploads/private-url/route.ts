import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { getAdminActorId, isStoreOwnedBy } from "../../../../../lib/store-ownership"
import { createTigrisPresignedGetUrl } from "../../../../../lib/tigris-storage"
import { MYSHOP_MODULE } from "../../../../../modules/myshop"
import MyshopModuleService from "../../../../../modules/myshop/service"
import type { PrivateFileUrlSchema } from "../../middlewares"

export async function POST(
  req: AuthenticatedMedusaRequest<PrivateFileUrlSchema>,
  res: MedusaResponse
) {
  const userId = getAdminActorId(req)
  if (!userId) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Sessão inválida.")
  }

  const { store_id: storeId, key, expires_in_seconds: expiresInSeconds } =
    req.validatedBody

  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const [store] = await myshopService.listMyshopStores(
    { id: storeId, owner_user_id: userId },
    { select: ["id", "owner_user_id"], take: 1 }
  )
  if (!isStoreOwnedBy(store, userId)) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Loja nao encontrada.")
  }

  const signed = await createTigrisPresignedGetUrl({
    storeId: store.id,
    key,
    expiresInSeconds,
  })

  return res.status(200).json({
    ok: true,
    ...signed,
  })
}
