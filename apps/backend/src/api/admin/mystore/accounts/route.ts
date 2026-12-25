import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { MYSHOP_MODULE } from "../../../../modules/myshop"
import MyshopModuleService from "../../../../modules/myshop/service"
import { getAdminActorId } from "../../../../lib/store-ownership"

/** Admin accounts with how many stores each one owns. */
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const currentUserId = getAdminActorId(req)
  if (!currentUserId) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Sessao invalida.")
  }
  const userService = req.scope.resolve(Modules.USER)
  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const [[user], stores] = await Promise.all([
    userService.listUsers(
      { id: currentUserId },
      {
        select: ["id", "email", "first_name", "last_name", "avatar_url", "created_at"],
        take: 1,
      }
    ),
    myshopService.listMyshopStores(
      { owner_user_id: currentUserId },
      { take: 10_000 }
    ),
  ])

  return res.status(200).json({
    accounts: user
      ? [
          {
            ...user,
            store_count: stores.length,
            is_current: user.id === currentUserId,
          },
        ]
      : [],
  })
}
