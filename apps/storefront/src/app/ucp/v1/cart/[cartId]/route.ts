import { enforceUcpRateLimit } from "@lib/ucp/guard"
import { cancelCart, getCart, updateCart } from "@lib/ucp/operations"
import { readJsonBody, toResponse, UCP_CART } from "@lib/ucp/ucp"

type Context = { params: Promise<{ cartId: string }> }

export const GET = async (request: Request, { params }: Context) => {
  const limited = enforceUcpRateLimit(request, "cart", UCP_CART)
  if (limited) return toResponse(limited)

  return toResponse(await getCart(request, (await params).cartId))
}

export const PUT = async (request: Request, { params }: Context) => {
  const limited = enforceUcpRateLimit(request, "cart", UCP_CART)
  if (limited) return toResponse(limited)

  return toResponse(
    await updateCart(
      request,
      (await params).cartId,
      (await readJsonBody(request)) ?? {}
    )
  )
}

export const DELETE = async (request: Request, { params }: Context) => {
  const limited = enforceUcpRateLimit(request, "cart", UCP_CART)
  if (limited) return toResponse(limited)

  return toResponse(await cancelCart(request, (await params).cartId))
}
