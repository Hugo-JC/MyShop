import { enforceUcpRateLimit } from "@lib/ucp/guard"
import { cancelCheckout } from "@lib/ucp/operations"
import { toResponse, UCP_CHECKOUT } from "@lib/ucp/ucp"

export const POST = async (
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) => {
  const limited = enforceUcpRateLimit(request, "checkout", UCP_CHECKOUT)
  if (limited) return toResponse(limited)

  return toResponse(await cancelCheckout(request, (await params).id))
}
