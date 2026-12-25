import type { MedusaContainer } from "@medusajs/framework/types"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { MCP_MODULE } from "../modules/mcp"
import { MYSHOP_MODULE } from "../modules/myshop"
import type MyshopModuleService from "../modules/myshop/service"
import deleteMyshopStoreWorkflow from "../workflows/delete-myshop-store"
import { invalidateStoreCaches } from "./store-sync"

export type AccountDeletionSummary = {
  user_id: string
  email: string
  deleted_store_ids: string[]
  deleted_auth_identities: number
  deleted_invites: number
}

type Removable = { id: string }

/** Best-effort list+delete on optional module methods (MCP tables). */
async function purge(
  service: Record<string, unknown>,
  list: string,
  remove: string,
  filters: Record<string, unknown>
): Promise<number> {
  const listFn = service[list] as
    | ((f: Record<string, unknown>, c?: unknown) => Promise<Removable[]>)
    | undefined
  const deleteFn = service[remove] as
    | ((ids: string[]) => Promise<unknown>)
    | undefined
  if (typeof listFn !== "function" || typeof deleteFn !== "function") return 0
  const rows = await listFn.call(service, filters, { select: ["id"], take: 10_000 })
  if (rows.length === 0) return 0
  await deleteFn.call(service, rows.map((r) => r.id))
  return rows.length
}

/**
 * Permanently deletes an admin account and everything that belongs to it:
 * every store it owns (themes, publications, domains, wishlists, sales
 * channel), its MCP grants / codes / pending actions, its login identities
 * and pending invites for its e-mail, and finally the user row itself.
 *
 * Rows are hard-deleted, so the e-mail can sign up again and the new account
 * starts with zero stores.
 */
export async function deleteAdminAccount(
  container: MedusaContainer,
  userId: string
): Promise<AccountDeletionSummary> {
  const userService = container.resolve(Modules.USER)
  const authService = container.resolve(Modules.AUTH)
  const myshopService = container.resolve<MyshopModuleService>(MYSHOP_MODULE)

  const [user] = await userService.listUsers({ id: userId }, { take: 1 })
  if (!user) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Conta não encontrada.")
  }

  // 1. Stores owned by the account (full cleanup via the existing workflow).
  const stores = await myshopService.listMyshopStores(
    { owner_user_id: userId },
    { select: ["id", "slug"], take: 10_000 }
  )
  const deletedStoreIds: string[] = []
  for (const store of stores) {
    await deleteMyshopStoreWorkflow(container).run({
      input: { store_id: store.id },
    })
    deletedStoreIds.push(store.id)
  }

  // 2. MCP records tied to the user or to the stores just removed.
  let mcpService: Record<string, unknown> | null = null
  try {
    mcpService = container.resolve<Record<string, unknown>>(MCP_MODULE)
  } catch {
    mcpService = null
  }
  if (mcpService) {
    await purge(mcpService, "listMcpClientGrants", "deleteMcpClientGrants", {
      owner_user_id: userId,
    })
    await purge(mcpService, "listMcpOauthAuthCodes", "deleteMcpOauthAuthCodes", {
      user_id: userId,
    })
    await purge(mcpService, "listMcpPendingActions", "deleteMcpPendingActions", {
      requested_by_user_id: userId,
    })
    await purge(mcpService, "listMcpAuditLogs", "deleteMcpAuditLogs", {
      owner_user_id: userId,
    })
    if (deletedStoreIds.length > 0) {
      await purge(
        mcpService,
        "listMcpStoreAuthorizations",
        "deleteMcpStoreAuthorizations",
        { store_id: deletedStoreIds }
      )
      await purge(mcpService, "listMcpPendingActions", "deleteMcpPendingActions", {
        store_id: deletedStoreIds,
      })
      await purge(mcpService, "listMcpAuditLogs", "deleteMcpAuditLogs", {
        store_id: deletedStoreIds,
      })
    }
  }

  // 3. Login identities (email/password, Google…) linked to this user.
  const identities = await authService.listAuthIdentities(
    {},
    { relations: ["provider_identities"], take: 10_000 }
  )
  const email = (user.email || "").toLowerCase()
  const ownIdentityIds = identities
    .filter((identity) => {
      const meta = (identity.app_metadata ?? {}) as Record<string, unknown>
      if (meta.user_id === userId) return true
      return (identity.provider_identities ?? []).some(
        (p) => (p.entity_id || "").toLowerCase() === email && Boolean(email)
      )
    })
    .map((identity) => identity.id)
  if (ownIdentityIds.length > 0) {
    await authService.deleteAuthIdentities(ownIdentityIds)
  }

  // 4. Pending invites for the same e-mail.
  const invites = email
    ? await userService.listInvites({ email }, { select: ["id"], take: 100 })
    : []
  if (invites.length > 0) {
    await userService.deleteInvites(invites.map((i) => i.id))
  }

  // 5. The account itself (hard delete).
  await userService.deleteUsers([userId])

  await invalidateStoreCaches(undefined, undefined, "account.deleted").catch(
    () => {}
  )

  return {
    user_id: userId,
    email: user.email,
    deleted_store_ids: deletedStoreIds,
    deleted_auth_identities: ownIdentityIds.length,
    deleted_invites: invites.length,
  }
}
