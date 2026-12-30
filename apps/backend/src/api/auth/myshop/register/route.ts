import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import type { AuthenticationInput } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import { createUserAccountWorkflow } from "@medusajs/medusa/core-flows"
import { validateAdminSignupInput } from "../../../../lib/admin-signup"

export const AdminSignupBodySchema = z.strictObject({
  first_name: z.string().trim().min(2).max(50),
  last_name: z.string().trim().min(2).max(50),
  email: z.string().trim().min(5).max(160),
  password: z.string().min(8).max(128),
  confirm_password: z.string().min(8).max(128),
})
export type AdminSignupBodySchema = z.infer<typeof AdminSignupBodySchema>

/**
 * Registers a new merchant admin account using Medusa's official emailpass
 * auth provider (scrypt password hashing) and `createUserAccountWorkflow`.
 * Each newly registered account is isolated by `owner_user_id` and starts with
 * zero stores, unable to access any other account's stores or catalog data.
 */
export async function POST(
  req: MedusaRequest<AdminSignupBodySchema>,
  res: MedusaResponse
) {
  const rawBody = (req.validatedBody ?? req.body ?? {}) as Record<string, unknown>
  const validation = validateAdminSignupInput(rawBody)
  if (!validation.ok) {
    return res.status(400).json({
      type: "invalid_data",
      message: validation.message,
      errors: validation.fieldErrors,
    })
  }

  const { first_name, last_name, email, password } = validation.normalized

  const userService = req.scope.resolve(Modules.USER)
  const existingUsers = await userService.listUsers(
    { email },
    { select: ["id", "email"], take: 1 }
  )
  if (existingUsers.length > 0) {
    return res.status(409).json({
      type: "duplicate_error",
      message: "Já existe uma conta registada com este e-mail.",
    })
  }

  const authService = req.scope.resolve(Modules.AUTH)
  const existingIdentities = await authService
    .listAuthIdentities(
      {
        provider_identities: {
          entity_id: email,
          provider: "emailpass",
        },
      },
      { select: ["id", "app_metadata"], take: 1 }
    )
    .catch(() => [])

  if (existingIdentities.length > 0) {
    return res.status(409).json({
      type: "duplicate_error",
      message: "Já existe uma conta registada com este e-mail.",
    })
  }

  const authInput: AuthenticationInput = {
    url: req.url,
    headers: req.headers as Record<string, string>,
    query: req.query as Record<string, string>,
    body: { email, password },
    protocol: req.protocol,
  }

  const authResult = await authService.register("emailpass", authInput)
  if (!authResult.success || !authResult.authIdentity?.id) {
    return res.status(409).json({
      type: "duplicate_error",
      message:
        "Não foi possível registar este e-mail. Verifica se já existe uma conta.",
    })
  }

  const authIdentityId = authResult.authIdentity.id

  try {
    const { result: user } = await createUserAccountWorkflow(req.scope).run({
      input: {
        authIdentityId,
        userData: {
          email,
          first_name,
          last_name,
          metadata: {
            myshop_self_registered: true,
          },
        },
      },
    })

    return res.status(201).json({
      ok: true,
      user: {
        id: user.id,
        email: user.email,
        first_name: user.first_name ?? first_name,
        last_name: user.last_name ?? last_name,
      },
    })
  } catch (error) {
    // Roll back the newly created auth identity so the email is not left stuck.
    try {
      await authService.deleteAuthIdentities([authIdentityId])
    } catch {
      // Best-effort cleanup
    }
    const message =
      error instanceof Error && error.message
        ? error.message
        : "Não foi possível concluir o registo da conta."
    return res.status(400).json({
      type: "invalid_data",
      message,
    })
  }
}
