import { enforceUcpRateLimit } from "@lib/ucp/guard"
import { createCart } from "@lib/ucp/operations"
import { readJsonBody, toResponse, UCP_CART } from "@lib/ucp/ucp"

export const POST = async (request: Request) => {
  const limited = enforceUcpRateLimit(request, "cart", UCP_CART)
  if (limited) return toResponse(limited)

  return toResponse(
    await createCart(
      request,
      (await readJsonBody(request)) ?? {},
      request.headers.get("idempotency-key")
    )
  )
}
