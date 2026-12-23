import "server-only"

import { handleMcpRequest } from "@lib/ucp/mcp"
import { UCP_MCP_PATH } from "@lib/ucp/ucp"
import {
  MCP_TENANT_HEADER,
  type McpServerStatus,
  type McpToolSummary,
} from "@modules/theme-studio/lib/mcp-apps"

type JsonRpcResult = {
  result?: Record<string, unknown>
  error?: { message?: string }
}

export function toMcpEndpointUrl(origin: string): string {
  return `${origin.replace(/\/+$/, "")}${UCP_MCP_PATH}`
}

async function callMcpTool(
  method: string,
  params: Record<string, unknown>,
  tenantSlug?: string
): Promise<Record<string, unknown>> {
  const headers: Record<string, string> = { "content-type": "application/json" }
  if (tenantSlug) headers[MCP_TENANT_HEADER] = tenantSlug

  const response = await handleMcpRequest(
    new Request(`http://mcp.internal${UCP_MCP_PATH}`, {
      method: "POST",
      headers,
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    })
  )

  if (!response.ok) {
    throw new Error(`O servidor MCP respondeu ${response.status}.`)
  }

  const payload = (await response.json()) as JsonRpcResult
  if (payload.error) {
    throw new Error(payload.error.message || "O servidor MCP devolveu um erro.")
  }
  return payload.result ?? {}
}

/** Runs the real MCP handshake (initialize + tools/list) against the storefront server. */
export async function probeMcpServer(tenantSlug?: string): Promise<McpServerStatus> {
  const checkedAt = new Date().toISOString()
  try {
    const init = await callMcpTool(
      "initialize",
      {
        protocolVersion: "2025-11-25",
        capabilities: {},
        clientInfo: { name: "myshop-theme-studio", version: "1.0.0" },
      },
      tenantSlug
    )
    const listed = await callMcpTool("tools/list", {}, tenantSlug)

    const rawTools = Array.isArray(listed.tools)
      ? (listed.tools as Array<{ name?: unknown; description?: unknown }>)
      : []
    const tools: McpToolSummary[] = rawTools
      .filter((tool) => typeof tool?.name === "string")
      .map((tool) => ({
        name: String(tool.name),
        description: typeof tool.description === "string" ? tool.description : "",
      }))

    const info = (init.serverInfo ?? {}) as { name?: unknown; version?: unknown }

    return {
      online: true,
      checkedAt,
      protocolVersion:
        typeof init.protocolVersion === "string" ? init.protocolVersion : undefined,
      serverName: typeof info.name === "string" ? info.name : undefined,
      serverVersion: typeof info.version === "string" ? info.version : undefined,
      tools,
    }
  } catch (error) {
    return {
      online: false,
      checkedAt,
      tools: [],
      error:
        error instanceof Error
          ? error.message
          : "Não foi possível contactar o servidor MCP.",
    }
  }
}
