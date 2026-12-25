import { checkRequestRateLimit } from "@lib/request-rate-limit"
import { handleMcpRequest } from "@lib/ucp/mcp"

const MCP_RATE_LIMIT = { max: 120, windowMs: 60_000 }

export const POST = (request: Request) => {
  const limit = checkRequestRateLimit(request, {
    scope: "ucp:mcp",
    ...MCP_RATE_LIMIT,
  })
  if (!limit.allowed) {
    return Response.json(
      {
        jsonrpc: "2.0",
        id: null,
        error: { code: -32029, message: "Too many requests" },
      },
      {
        status: 429,
        headers: {
          "Cache-Control": "no-store",
          "Retry-After": String(limit.retryAfterSeconds),
        },
      }
    )
  }

  return handleMcpRequest(request)
}

export const GET = () =>
  new Response("Method Not Allowed", { status: 405, headers: { Allow: "POST" } })
