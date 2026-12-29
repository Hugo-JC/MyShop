import type { MedusaContainer } from "@medusajs/framework/types"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { MCP_MODULE } from "../modules/mcp"
import { MYSHOP_MODULE } from "../modules/myshop"
import type MyshopModuleService from "../modules/myshop/service"
import deleteMyshopStoreWorkflow from "../workflows/delete-myshop-store"
import { deleteCachedKey } from "./cache"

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
  const rows = await listFn.call(service, filters, { select: ["id"], take: 500 })
  if (rows.length === 0) return 0
  await deleteFn.call(service, rows.map((r) => r.id))
  return rows.length
}

/**
 * Finds only the auth identities that belong to the target user/email using
 * targeted provider filters and bounded pagination instead of loading up to
 * 10,000 identities across all accounts into memory at once.
 */
async function findUserAuthIdentityIds(
  authService: {
    listAuthIdentities: (
      filters?: Record<string, unknown>,
      config?: Record<string, unknown>
    ) => Promise<
      Array<{
        id: string
        app_metadata?: Record<string, unknown> | null
        provider_identities?: Array<{ entity_id?: string | null }> | null
      }>
    >
  },
  userId: string,
  email: string
): Promise<string[]> {
  const matched = new Set<string>()
  const normalizedEmail = email.trim().toLowerCase()

  if (normalizedEmail) {
    const byEmail = await authService
      .listAuthIdentities(
        { provider_identities: { entity_id: normalizedEmail } },
        { relations: ["provider_identities"], take: 50 }
      )
      .catch(() => [])
    for (const identity of byEmail) {
      matched.add(identity.id)
    }
  }

  // Fallback bounded scan strictly to catch identities linked only via app_metadata.user_id
  const pageSize = 200
  const maxPages = 10
  for (let page = 0; page < maxPages; page += 1) {
    const batch = await authService.listAuthIdentities(
      {},
      {
        select: ["id", "app_metadata"],
        relations: ["provider_identities"],
        take: pageSize,
        skip: page * pageSize,
      }
    )
    for (const identity of batch) {
      const meta = (identity.app_metadata ?? {}) as Record<string, unknown>
      if (meta.user_id === userId) {
        matched.add(identity.id)
        continue
      }
      if (
        normalizedEmail &&
        (identity.provider_identities ?? []).some(
          (provider) => (provider.entity_id || "").toLowerCase() === normalizedEmail
        )
      ) {
        matched.add(identity.id)
      }
    }
    if (batch.length < pageSize) {
      break
    }
  }

  return Array.from(matched)
}

/**
 * Permanently deletes an admin account and everything that belongs to it:
 * every store it owns (themes, publications, domains, Tigris prefix, wishlists,
 * sales channel), its MCP grants / codes / pending actions, its login identities
 * and pending invites for its e-mail, and finally the user row itself.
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

  // 1. Stores owned by the account (each workflow run performs scoped cache, Tigris & KV cleanup).
  const stores = await myshopService.listMyshopStores(
    { owner_user_id: userId },
    { select: ["id", "slug"], take: 500 }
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

  // 3. Targeted login identities lookup (no unbounded 10k platform-wide load).
  const email = (user.email || "").toLowerCase()
  const ownIdentityIds = await findUserAuthIdentityIds(authService, userId, email)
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

  // Avoid global multi-store cache wipe: each deleted store already invalidated its own scope.
  await deleteCachedKey("myshop:store:public-directory").catch(() => {})

  return {
    user_id: userId,
    email: user.email,
    deleted_store_ids: deletedStoreIds,
    deleted_auth_identities: ownIdentityIds.length,
    deleted_invites: invites.length,
  }
}
