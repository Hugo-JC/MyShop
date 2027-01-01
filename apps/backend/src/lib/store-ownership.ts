import type {
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MYSHOP_MODULE } from "../modules/myshop"
import type MyshopModuleService from "../modules/myshop/service"

/**
 * Store ownership for the admin.
 *
 * Every MyShop store belongs to the admin user that created it
 * (`myshop_store.owner_user_id`). An admin only lists and opens their own
 * stores, so a brand-new account — including one re-created after deleting
 * the old account — starts with zero stores.
 */

type AuthContextLike = {
  auth_context?: { actor_id?: string; actor_type?: string }
}

export function getAdminActorId(req: MedusaRequest): string | null {
  const ctx = (req as unknown as AuthContextLike).auth_context
  if (!ctx?.actor_id) return null
  if (ctx.actor_type && ctx.actor_type !== "user") return null
  return ctx.actor_id
}

export function isStoreOwnedBy(
  store: { owner_user_id?: string | null } | null | undefined,
  userId: string | null
): boolean {
  return Boolean(store && userId && store.owner_user_id === userId)
}

const STORE_PATH =
  /^\/admin\/(?:mystore|myshop)\/(?:mcp\/)?stores\/([^/?#]+)/

/** Reserved collection sub-paths that are not store ids. */
const NON_STORE_SEGMENTS = new Set(["sync"])

export function extractStoreIdFromAdminPath(path: string): string | null {
  const match = STORE_PATH.exec(path.split("?")[0] || "")
  if (!match) return null
  let id: string
  try {
    id = decodeURIComponent(match[1])
  } catch {
    return null
  }
  return NON_STORE_SEGMENTS.has(id) ? null : id
}

function hasMalformedStoreIdEncoding(path: string): boolean {
  const match = STORE_PATH.exec(path.split("?")[0] || "")
  if (!match) return false
  try {
    decodeURIComponent(match[1])
    return false
  } catch {
    return true
  }
}

/**
 * Blocks any `/admin/{mystore,myshop}/stores/:id/*` (and MCP store) request
 * for a store the signed-in admin does not own. Responds 404 instead of 403
 * so other accounts' stores are not even confirmed to exist.
 */
export async function enforceAdminStoreOwnershipMiddleware(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  const rawPath = req.originalUrl || req.path || ""
  if (hasMalformedStoreIdEncoding(rawPath)) {
    return res
      .status(400)
      .json({ type: "invalid_data", message: "Identificador de loja inválido." })
  }

  const storeId = extractStoreIdFromAdminPath(rawPath)
  if (!storeId) return next()

  const userId = getAdminActorId(req)
  if (!userId) {
    return res.status(401).json({ message: "Sessão inválida." })
  }

  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const [store] = await myshopService.listMyshopStores(
    { id: storeId },
    { select: ["id", "owner_user_id"], take: 1 }
  )

  if (!isStoreOwnedBy(store, userId)) {
    return res
      .status(404)
      .json({ type: "not_found", message: `Loja '${storeId}' nao encontrada` })
  }

  return next()
}
