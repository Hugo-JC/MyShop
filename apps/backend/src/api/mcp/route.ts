import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { NodeStreamableHTTPServerTransport } from "@modelcontextprotocol/node"
import { getBackendEnv } from "../../lib/env"
import {
  authenticateMcpRequest,
  buildWwwAuthenticateHeader,
  extractBearerToken,
} from "../../lib/mcp/auth"
import { MCP_PAT_PREFIX } from "../../lib/mcp/constants"
import { createMyshopMcpServer } from "../../lib/mcp/server"

function applyMcpCorsHeaders(res: MedusaResponse) {
  res.setHeader("Access-Control-Allow-Origin", "*")
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS")
  res.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization, Accept, MCP-Protocol-Version, Mcp-Session-Id, Last-Event-ID"
  )
  res.setHeader("Access-Control-Expose-Headers", "Mcp-Session-Id, WWW-Authenticate")
}

export async function OPTIONS(_req: MedusaRequest, res: MedusaResponse) {
  applyMcpCorsHeaders(res)
  res.setHeader("Allow", "POST, OPTIONS")
  return res.status(204).end()
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  applyMcpCorsHeaders(res)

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
    try {
      const rawToken = extractBearerToken(req)
      const tokenKind = !rawToken
        ? "none"
        : rawToken.startsWith(MCP_PAT_PREFIX)
          ? "pat"
          : rawToken.split(".").length === 3
            ? "jwt"
            : "other"
      const logger = req.scope.resolve(ContainerRegistrationKeys.LOGGER) as
        | { warn?: (msg: string) => void }
        | undefined
      logger?.warn?.(
        `[mcp] POST /mcp 401: code=${auth.code} token_kind=${tokenKind} reason="${auth.message}"`
      )
    } catch {
      // never fail 401 challenge because of logging
    }
    res.setHeader(
      "WWW-Authenticate",
      buildWwwAuthenticateHeader(auth.code, auth.message)
    )
    return res.status(401).json({
      error: auth.code === "missing_token" ? "unauthorized" : auth.code,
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
    enableJsonResponse: true,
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
  applyMcpCorsHeaders(res)
  res.setHeader("Allow", "POST, OPTIONS")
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
  applyMcpCorsHeaders(res)
  res.setHeader("Allow", "POST, OPTIONS")
  return res.status(405).json({
    jsonrpc: "2.0",
    error: {
      code: -32000,
      message: "Metodo DELETE nao suportado em modo stateless.",
    },
    id: null,
  })
}
