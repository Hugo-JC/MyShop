import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { NodeStreamableHTTPServerTransport } from "@modelcontextprotocol/node"
import { getBackendEnv } from "../../../lib/env"
import {
  authenticateMcpRequest,
  buildWwwAuthenticateHeader,
} from "../../../lib/mcp/auth"
import { createMyshopMcpServer } from "../../../lib/mcp/server"

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  if (getBackendEnv().MCP_ENABLED !== "true") {
    return res.status(503).json({
      jsonrpc: "2.0",
      error: {
        code: -32000,
        message: "Servidor MCP temporariamente desativado.",
      },
      id: null,
    })
  }

  const auth = await authenticateMcpRequest(req.scope, req)
  if (!auth.ok) {
    res.setHeader(
      "WWW-Authenticate",
      buildWwwAuthenticateHeader(auth.code, auth.message)
    )
    return res.status(401).json({
      error: auth.code,
      error_description: auth.message,
    })
  }

  const clientIp =
    (Array.isArray(req.headers["x-forwarded-for"])
      ? req.headers["x-forwarded-for"][req.headers["x-forwarded-for"].length - 1]
      : typeof req.headers["x-forwarded-for"] === "string"
        ? req.headers["x-forwarded-for"].split(",").pop()?.trim()
        : undefined) || req.ip || null

  const server = createMyshopMcpServer({
    container: req.scope,
    principal: auth.principal,
    clientIp,
  })

  const transport = new NodeStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
  })

  res.on("close", () => {
    void transport.close().catch(() => undefined)
    void server.close().catch(() => undefined)
  })

  await server.connect(transport)
  await transport.handleRequest(
    req as unknown as Parameters<typeof transport.handleRequest>[0],
    res as unknown as Parameters<typeof transport.handleRequest>[1],
    req.body
  )
}

export async function GET(_req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Allow", "POST")
  return res.status(405).json({
    jsonrpc: "2.0",
    error: {
      code: -32000,
      message: "Metodo GET nao suportado em modo stateless. Utilize POST /mcp.",
    },
    id: null,
  })
}

export async function DELETE(_req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Allow", "POST")
  return res.status(405).json({
    jsonrpc: "2.0",
    error: {
      code: -32000,
      message: "Metodo DELETE nao suportado em modo stateless.",
    },
    id: null,
  })
}
