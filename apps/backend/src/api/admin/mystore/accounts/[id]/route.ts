import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { deleteAdminAccount } from "../../../../../lib/account-deletion"
import { getAdminActorId } from "../../../../../lib/store-ownership"

/**
 * Permanently deletes an admin account and all of its stores.
 * The caller must repeat the account e-mail (`confirm_email`) so a single
 * misclick can't wipe an account. `:id` may be `me`.
 */
export async function DELETE(
  req: AuthenticatedMedusaRequest<{ confirm_email?: string }>,
  res: MedusaResponse
) {
  const currentUserId = getAdminActorId(req)
  if (!currentUserId) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Sessão inválida.")
  }

  const targetId = req.params.id === "me" ? currentUserId : req.params.id
  if (targetId !== currentUserId) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "So pode eliminar a propria conta."
    )
  }
  const userService = req.scope.resolve(Modules.USER)
  const [target] = await userService.listUsers({ id: targetId }, { take: 1 })
  if (!target) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Conta não encontrada.")
  }

  const body = (req.body ?? {}) as { confirm_email?: unknown }
  const confirm =
    typeof body.confirm_email === "string"
      ? body.confirm_email
      : typeof req.query?.confirm_email === "string"
        ? (req.query.confirm_email as string)
        : ""
  if (confirm.trim().toLowerCase() !== (target.email || "").toLowerCase()) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Escreve o e-mail da conta para confirmar."
    )
  }

  const summary = await deleteAdminAccount(req.scope, targetId)

  const isSelf = targetId === currentUserId
  if (isSelf) {
    // End the current session; the user no longer exists.
    const session = (req as unknown as {
      session?: { destroy?: (cb: (err?: unknown) => void) => void }
    }).session
    await new Promise<void>((resolve) => {
      if (typeof session?.destroy === "function") session.destroy(() => resolve())
      else resolve()
    })
  }

  return res.status(200).json({ deleted: true, self: isSelf, ...summary })
}
