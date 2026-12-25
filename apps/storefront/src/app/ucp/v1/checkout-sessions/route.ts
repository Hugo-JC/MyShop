import { enforceUcpRateLimit } from "@lib/ucp/guard"
import { createCheckout } from "@lib/ucp/operations"
import { readJsonBody, toResponse, UCP_CHECKOUT } from "@lib/ucp/ucp"

export const POST = async (request: Request) => {
  const limited = enforceUcpRateLimit(request, "checkout", UCP_CHECKOUT)
  if (limited) return toResponse(limited)

  return toResponse(
    await createCheckout(
      request,
      (await readJsonBody(request)) ?? {},
      request.headers.get("idempotency-key")
    )
  )
}
