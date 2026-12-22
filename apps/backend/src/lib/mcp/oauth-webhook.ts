import crypto from "crypto"
import dns from "node:dns/promises"
import net from "node:net"
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { getBackendEnv } from "../env"
import { isPrivateOrReservedIp } from "./cimd"

export type OAuthCompletionEventName =
  | "mcp.oauth.consent_approved"
  | "mcp.oauth.consent_denied"
  | "mcp.oauth.token_issued"

export type OAuthCompletionPayload = {
  event: OAuthCompletionEventName
  event_id: string
  timestamp: string
  client_id: string
  client_name?: string
  grant_id?: string
  user_id: string
  scopes: string[]
  allowed_store_count: number
  issuer: string
  resource: string
}

const WEBHOOK_TIMEOUT_MS = 3000

export function signWebhookPayload(
  rawBody: string,
  timestamp: string,
  secret: string
): string {
  return crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody}`)
    .digest("hex")
}

export function validateWebhookUrlFormat(rawUrl: string): URL | null {
  let parsed: URL
  try {
    parsed = new URL(rawUrl.trim())
  } catch {
    return null
  }
  if (parsed.protocol !== "https:") {
    return null
  }
  if (parsed.hash || parsed.username || parsed.password) {
    return null
  }
  const host = parsed.hostname.toLowerCase()
  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    return null
  }
  const bareHost =
    host.startsWith("[") && host.endsWith("]") ? host.slice(1, -1) : host
  if (net.isIP(bareHost) !== 0 && isPrivateOrReservedIp(bareHost)) {
    return null
  }
  return parsed
}

async function resolveSafeWebhookUrl(rawUrl: string): Promise<URL | null> {
  const parsed = validateWebhookUrlFormat(rawUrl)
  if (!parsed) {
    return null
  }
  const host = parsed.hostname.toLowerCase()
  const bareHost =
    host.startsWith("[") && host.endsWith("]") ? host.slice(1, -1) : host
  if (net.isIP(bareHost) !== 0) {
    return isPrivateOrReservedIp(bareHost) ? null : parsed
  }
  try {
    const records = await dns.lookup(bareHost, { all: true })
    if (records.length === 0) {
      return null
    }
    if (records.some((r) => isPrivateOrReservedIp(r.address))) {
      return null
    }
  } catch {
    return null
  }
  return parsed
}

export function buildOAuthCompletionPayload(input: {
  event: OAuthCompletionEventName
  clientId: string
  clientName?: string
  grantId?: string
  userId: string
  scopes: string[]
  allowedStoreCount: number
  issuer: string
  resource: string
}): OAuthCompletionPayload {
  return {
    event: input.event,
    event_id: `evt_${crypto.randomBytes(12).toString("base64url")}`,
    timestamp: new Date().toISOString(),
    client_id: input.clientId,
    ...(input.clientName ? { client_name: input.clientName } : {}),
    ...(input.grantId ? { grant_id: input.grantId } : {}),
    user_id: input.userId,
    scopes: input.scopes,
    allowed_store_count: Math.max(0, input.allowedStoreCount),
    issuer: input.issuer,
    resource: input.resource,
  }
}

export function dispatchOAuthCompletionEvent(
  container: MedusaContainer,
  input: {
    event: OAuthCompletionEventName
    clientId: string
    clientName?: string
    grantId?: string
    userId: string
    scopes: string[]
    allowedStoreCount: number
    issuer: string
    resource: string
  }
): void {
  const payload = buildOAuthCompletionPayload(input)

  void (async () => {
    let logger: { warn?: (msg: string) => void; info?: (msg: string) => void } | undefined
    try {
      logger = container.resolve(ContainerRegistrationKeys.LOGGER) as typeof logger
    } catch {
      logger = undefined
    }

    try {
      const eventBus = container.resolve(Modules.EVENT_BUS) as {
        emit?: (data: { name: string; data: OAuthCompletionPayload }) => Promise<void>
      }
      await eventBus?.emit?.({
        name: payload.event,
        data: payload,
      })
    } catch {
      // Internal event bus emission must never block OAuth responses.
    }

    const env = getBackendEnv()
    const webhookUrl = env.MCP_OAUTH_WEBHOOK_URL?.trim()
    if (!webhookUrl) {
      return
    }

    const safeUrl = await resolveSafeWebhookUrl(webhookUrl)
    if (!safeUrl) {
      logger?.warn?.(
        `[mcp-oauth-webhook] Skipped event=${payload.event}: MCP_OAUTH_WEBHOOK_URL must be a public https:// endpoint.`
      )
      return
    }

    const rawBody = JSON.stringify(payload)
    const timestamp = String(Math.floor(Date.now() / 1000))
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "X-MyShop-Event": payload.event,
      "X-MyShop-Event-Id": payload.event_id,
      "X-MyShop-Timestamp": timestamp,
    }

    const secret = env.MCP_OAUTH_WEBHOOK_SECRET?.trim()
    if (secret) {
      headers["X-MyShop-Signature-256"] = `sha256=${signWebhookPayload(
        rawBody,
        timestamp,
        secret
      )}`
    }

    try {
      const response = await fetch(safeUrl.toString(), {
        method: "POST",
        headers,
        body: rawBody,
        redirect: "manual",
        signal: AbortSignal.timeout(WEBHOOK_TIMEOUT_MS),
      })
      if (!response.ok) {
        logger?.warn?.(
          `[mcp-oauth-webhook] Delivery non-2xx event=${payload.event} status=${response.status}`
        )
      }
    } catch {
      logger?.warn?.(
        `[mcp-oauth-webhook] Delivery failed event=${payload.event}`
      )
    }
  })()
}
