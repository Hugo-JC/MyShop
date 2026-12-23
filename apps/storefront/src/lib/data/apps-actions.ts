"use server"

import { getActiveTenantIdentifier } from "@lib/data/themes"
import {
  parseConnectedApps,
  readConnectedApps,
  writeConnectedApps,
} from "@lib/mcp-apps-cookie"
import { probeMcpServer } from "@lib/mcp-status"
import {
  isMcpAppId,
  MCP_APPS_COOKIE,
  type ConnectedMcpApp,
  type McpServerStatus,
} from "@modules/theme-studio/lib/mcp-apps"
import { cookies } from "next/headers"

async function activeTenantSlug(): Promise<string | undefined> {
  try {
    const active = await getActiveTenantIdentifier()
    return active.tenant || undefined
  } catch {
    return undefined
  }
}

export async function refreshMcpStatusAction(): Promise<McpServerStatus> {
  return probeMcpServer(await activeTenantSlug())
}

export type ConnectMcpAppResult =
  | { ok: true; apps: ConnectedMcpApp[]; status: McpServerStatus }
  | { ok: false; error: string; status?: McpServerStatus }

export async function connectMcpAppAction(
  appId: string
): Promise<ConnectMcpAppResult> {
  if (!isMcpAppId(appId)) {
    return { ok: false, error: "Aplicativo desconhecido." }
  }

  const status = await probeMcpServer(await activeTenantSlug())
  if (!status.online) {
    return {
      ok: false,
      error:
        status.error ||
        "O servidor MCP não está a responder. Tente novamente dentro de momentos.",
      status,
    }
  }

  const store = await cookies()
  const current = parseConnectedApps(store.get(MCP_APPS_COOKIE)?.value)
  const apps = current.some((app) => app.appId === appId)
    ? current
    : [{ appId, connectedAt: new Date().toISOString() }, ...current]

  await writeConnectedApps(apps)
  return { ok: true, apps, status }
}

export async function disconnectMcpAppAction(
  appId: string
): Promise<{ ok: true; apps: ConnectedMcpApp[] } | { ok: false; error: string }> {
  if (!isMcpAppId(appId)) {
    return { ok: false, error: "Aplicativo desconhecido." }
  }
  const current = await readConnectedApps()
  const apps = current.filter((app) => app.appId !== appId)
  await writeConnectedApps(apps)
  return { ok: true, apps }
}
