import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import { MYSHOP_MODULE } from "../../../../modules/myshop"
import MyshopModuleService from "../../../../modules/myshop/service"
import { getAdminActorId } from "../../../../lib/store-ownership"

/** Admin accounts with how many stores each one owns. */
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const currentUserId = getAdminActorId(req)
  const userService = req.scope.resolve(Modules.USER)
  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)

  const [users, stores] = await Promise.all([
    userService.listUsers(
      {},
      {
        select: ["id", "email", "first_name", "last_name", "avatar_url", "created_at"],
        order: { created_at: "ASC" },
        take: 500,
      }
    ),
    myshopService.listMyshopStores(
      {},
      { select: ["id", "owner_user_id"], take: 10_000 }
    ),
  ])

  const storeCount = new Map<string, number>()
  for (const store of stores) {
    if (!store.owner_user_id) continue
    storeCount.set(
      store.owner_user_id,
      (storeCount.get(store.owner_user_id) ?? 0) + 1
    )
  }

  return res.status(200).json({
    accounts: users.map((user) => ({
      ...user,
      store_count: storeCount.get(user.id) ?? 0,
      is_current: user.id === currentUserId,
    })),
  })
}
