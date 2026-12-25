import { enforceUcpRateLimit } from "@lib/ucp/guard"
import { lookupCatalog } from "@lib/ucp/operations"
import { readJsonBody, toResponse, UCP_CATALOG_LOOKUP } from "@lib/ucp/ucp"

export const POST = async (request: Request) => {
  const limited = enforceUcpRateLimit(request, "catalog", UCP_CATALOG_LOOKUP)
  if (limited) return toResponse(limited)

  return toResponse(
    await lookupCatalog(request, (await readJsonBody(request)) ?? {})
  )
}
