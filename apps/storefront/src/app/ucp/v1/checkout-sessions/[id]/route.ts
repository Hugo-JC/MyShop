import { enforceUcpRateLimit } from "@lib/ucp/guard"
import { getCheckout, updateCheckout } from "@lib/ucp/operations"
import { readJsonBody, toResponse, UCP_CHECKOUT } from "@lib/ucp/ucp"

type Context = { params: Promise<{ id: string }> }

export const GET = async (request: Request, { params }: Context) => {
  const limited = enforceUcpRateLimit(request, "checkout", UCP_CHECKOUT)
  if (limited) return toResponse(limited)

  return toResponse(await getCheckout(request, (await params).id))
}

export const PUT = async (request: Request, { params }: Context) => {
  const limited = enforceUcpRateLimit(request, "checkout", UCP_CHECKOUT)
  if (limited) return toResponse(limited)

  return toResponse(
    await updateCheckout(
      request,
      (await params).id,
      (await readJsonBody(request)) ?? {}
    )
  )
}
