import { describe, expect, it } from "bun:test"
import type { McpServer } from "@modelcontextprotocol/server"
import { registerAllMcpTools } from "../../../lib/mcp/tools/register-all"
import {
  getMcpApp,
  isMcpAppId,
  resolveMcpAppId,
  storeAccessLabel,
  toConnectedApps,
} from "../mcp-apps"

describe("resolveMcpAppId", () => {
  it("maps known AI clients to their brand app", () => {
    expect(resolveMcpAppId("ChatGPT Connector")).toBe("chatgpt")
    expect(resolveMcpAppId("OpenAI")).toBe("chatgpt")
    expect(resolveMcpAppId("Claude Web")).toBe("claude")
    expect(resolveMcpAppId("Cursor")).toBe("cursor")
    expect(resolveMcpAppId("VS Code MCP")).toBe("vscode")
    expect(resolveMcpAppId("n8n workflow")).toBe("n8n")
  })

  it("falls back to the generic MCP client", () => {
    expect(resolveMcpAppId("Chave tecnica")).toBe("custom")
    expect(resolveMcpAppId(null)).toBe("custom")
  })
})

describe("toConnectedApps", () => {
  const now = Date.now()

  it("keeps active OAuth and PAT grants with their app identity", () => {
    const apps = toConnectedApps([
      {
        id: "grant_1",
        grant_type: "oauth",
        client_name: "ChatGPT",
        created_at: "2026-12-20T10:00:00.000Z",
        last_used_at: null,
      },
      {
        id: "grant_2",
        grant_type: "pat",
        client_name: "Chave tecnica",
        created_at: "2026-12-19T10:00:00.000Z",
        expires_at: new Date(now + 60_000).toISOString(),
      },
    ])

    expect(apps.map((app) => app.appId)).toEqual(["chatgpt", "custom"])
    expect(apps[1].grantType).toBe("pat")
  })

  it("drops revoked and expired grants", () => {
    const apps = toConnectedApps([
      {
        id: "grant_revoked",
        grant_type: "oauth",
        client_name: "Claude",
        created_at: "2026-12-20T10:00:00.000Z",
        revoked_at: "2026-12-21T10:00:00.000Z",
      },
      {
        id: "grant_expired",
        grant_type: "pat",
        client_name: "Cursor",
        created_at: "2026-12-01T10:00:00.000Z",
        expires_at: new Date(now - 60_000).toISOString(),
      },
    ])

    expect(apps).toHaveLength(0)
  })
})

describe("getMcpApp / isMcpAppId", () => {
  it("resolves known ids and rejects unknown values", () => {
    expect(getMcpApp("claude").name).toBe("Claude")
    expect(isMcpAppId("n8n")).toBe(true)
    expect(isMcpAppId("unknown")).toBe(false)
  })
})

describe("storeAccessLabel", () => {
  it("describes whether AI access is off, read-only or full", () => {
    expect(storeAccessLabel({ enabled: false, access_mode: "disabled" })).toBe(
      "Sem acesso das IAs"
    )
    expect(storeAccessLabel({ enabled: true, access_mode: "read_only" })).toBe(
      "Só leitura"
    )
    expect(storeAccessLabel({ enabled: true, access_mode: "full" })).toBe(
      "Leitura e escrita"
    )
  })
})

describe("registerAllMcpTools", () => {
  it("exposes tools for the admin status endpoint", () => {
    const tools: Array<{ name: string; description?: string }> = []
    const registrar = {
      registerTool(name: string, config?: { description?: string }) {
        tools.push({ name, description: config?.description })
      },
    }

    registerAllMcpTools(registrar as unknown as McpServer, {} as never)

    expect(tools.length).toBeGreaterThan(10)
    expect(tools.some((tool) => tool.name === "get_merchant_context")).toBe(true)
    expect(tools.every((tool) => tool.description?.length)).toBe(true)
  })
})
