import { enforceUcpRateLimit } from "@lib/ucp/guard"
import { searchCatalog } from "@lib/ucp/operations"
import {
  readJsonBody,
  toResponse,
  UCP_CATALOG_SEARCH,
} from "@lib/ucp/ucp"

export const POST = async (request: Request) => {
  const limited = enforceUcpRateLimit(request, "catalog", UCP_CATALOG_SEARCH)
  if (limited) return toResponse(limited)

  return toResponse(
    await searchCatalog(request, (await readJsonBody(request)) ?? {})
  )
}
