import "server-only"

import { getCookieSecurityOptions } from "@lib/data/cookies"
import {
  isMcpAppId,
  MCP_APPS_COOKIE,
  type ConnectedMcpApp,
  type McpAppId,
} from "@modules/theme-studio/lib/mcp-apps"
import { cookies } from "next/headers"

const COOKIE_MAX_AGE = 60 * 60 * 24 * 180

/** Accepts only well-formed entries with a known app id, newest first, no duplicates. */
export function parseConnectedApps(raw: string | undefined): ConnectedMcpApp[] {
  if (!raw) return []
  try {
    const decoded = JSON.parse(decodeURIComponent(raw))
    if (!Array.isArray(decoded)) return []
    const seen = new Set<McpAppId>()
    const apps: ConnectedMcpApp[] = []
    for (const entry of decoded) {
      if (!entry || typeof entry !== "object") continue
      const { appId, connectedAt } = entry as { appId?: unknown; connectedAt?: unknown }
      if (!isMcpAppId(appId) || seen.has(appId)) continue
      const date = typeof connectedAt === "string" ? new Date(connectedAt) : null
      const validDate = date && !Number.isNaN(date.getTime()) ? date : new Date()
      seen.add(appId)
      apps.push({ appId, connectedAt: validDate.toISOString() })
    }
    return apps.sort(
      (a, b) => new Date(b.connectedAt).getTime() - new Date(a.connectedAt).getTime()
    )
  } catch {
    return []
  }
}

export async function readConnectedApps(): Promise<ConnectedMcpApp[]> {
  try {
    const store = await cookies()
    return parseConnectedApps(store.get(MCP_APPS_COOKIE)?.value)
  } catch {
    return []
  }
}

export async function writeConnectedApps(apps: ConnectedMcpApp[]): Promise<void> {
  const store = await cookies()
  const baseOptions = await getCookieSecurityOptions({
    httpOnly: true,
    maxAge: COOKIE_MAX_AGE,
  })
  if (apps.length === 0) {
    store.set(MCP_APPS_COOKIE, "", { ...baseOptions, maxAge: 0 })
    return
  }
  store.set(
    MCP_APPS_COOKIE,
    encodeURIComponent(JSON.stringify(apps)),
    baseOptions
  )
}
