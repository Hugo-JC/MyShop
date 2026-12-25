import { MedusaContainer } from "@medusajs/framework"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { MYSHOP_MODULE } from "../modules/myshop"
import MyshopModuleService from "../modules/myshop/service"

/**
 * Stores created before ownership existed have no `owner_user_id`.
 * Hand them to the oldest admin account (the platform owner) so they stay
 * visible and can be deleted together with that account.
 */
export default async function assignStoreOwners({
  container,
}: {
  container: MedusaContainer
}) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const myshopService = container.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const userService = container.resolve(Modules.USER)

  const orphans = await myshopService.listMyshopStores(
    { owner_user_id: null },
    { select: ["id"], take: 10_000 }
  )
  if (orphans.length === 0) return

  const [firstUser] = await userService.listUsers(
    {},
    { select: ["id", "email"], order: { created_at: "ASC" }, take: 1 }
  )
  if (!firstUser) {
    logger.warn(
      `[assign-store-owners] ${orphans.length} loja(s) sem dono e nenhuma conta admin para as receber.`
    )
    return
  }

  await myshopService.updateMyshopStores(
    orphans.map((store) => ({ id: store.id, owner_user_id: firstUser.id }))
  )
  logger.info(
    `[assign-store-owners] ${orphans.length} loja(s) atribuídas a ${firstUser.email}.`
  )
}
