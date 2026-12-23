import crypto from "crypto"
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { getBackendEnv } from "../env"
import { readCookie, setIframeSafeCookie } from "../security"

export const MCP_OAUTH_TX_COOKIE = "_myshop_mcp_oauth_tx"
export const MCP_OAUTH_TX_TTL_SECONDS = 600

export const OAuthTxPayloadSchema = z.object({
  client_id: z.string().trim().min(1).max(300),
  redirect_uri: z.string().trim().min(1).max(500),
  code_challenge: z.string().trim().min(43).max(128),
  code_challenge_method: z.literal("S256"),
  state: z.string().trim().min(1).max(512).optional(),
  scope: z.string().trim().max(512).optional(),
  resource: z.string().trim().max(500).optional(),
  exp: z.number().int().positive(),
})

export type OAuthTxPayload = z.infer<typeof OAuthTxPayloadSchema>

function resolveSecret(overrideSecret?: string): string {
  return overrideSecret || getBackendEnv().COOKIE_SECRET
}

export function signOAuthTxToken(
  input: Omit<OAuthTxPayload, "exp">,
  options?: { secret?: string; nowSeconds?: number; ttlSeconds?: number }
): string {
  const now = options?.nowSeconds ?? Math.floor(Date.now() / 1000)
  const ttl = options?.ttlSeconds ?? MCP_OAUTH_TX_TTL_SECONDS
  const payload: OAuthTxPayload = {
    client_id: input.client_id,
    redirect_uri: input.redirect_uri,
    code_challenge: input.code_challenge,
    code_challenge_method: "S256",
    ...(input.state ? { state: input.state } : {}),
    ...(input.scope ? { scope: input.scope } : {}),
    ...(input.resource ? { resource: input.resource } : {}),
    exp: now + ttl,
  }
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url")
  const sig = crypto
    .createHmac("sha256", resolveSecret(options?.secret))
    .update(encoded)
    .digest("base64url")
  return `${encoded}.${sig}`
}

export function verifyOAuthTxToken(
  rawToken: string | undefined,
  options?: { secret?: string; nowSeconds?: number }
): OAuthTxPayload | null {
  if (!rawToken || typeof rawToken !== "string") {
    return null
  }
  const dotIdx = rawToken.indexOf(".")
  if (dotIdx <= 0 || rawToken.indexOf(".", dotIdx + 1) !== -1) {
    return null
  }
  const encoded = rawToken.slice(0, dotIdx)
  const sig = rawToken.slice(dotIdx + 1)
  if (!encoded || !sig) {
    return null
  }

  const expected = crypto
    .createHmac("sha256", resolveSecret(options?.secret))
    .update(encoded)
    .digest("base64url")

  const sigBuf = Buffer.from(sig, "utf8")
  const expectedBuf = Buffer.from(expected, "utf8")
  if (sigBuf.length !== expectedBuf.length) {
    return null
  }
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null
  }

  let decoded: unknown
  try {
    decoded = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"))
  } catch {
    return null
  }

  const parsed = OAuthTxPayloadSchema.safeParse(decoded)
  if (!parsed.success) {
    return null
  }

  const now = options?.nowSeconds ?? Math.floor(Date.now() / 1000)
  if (parsed.data.exp <= now) {
    return null
  }

  return parsed.data
}

export function setOAuthTxCookie(
  req: MedusaRequest,
  res: MedusaResponse,
  input: Omit<OAuthTxPayload, "exp">
): void {
  const token = signOAuthTxToken(input)
  setIframeSafeCookie(req, res, MCP_OAUTH_TX_COOKIE, token, MCP_OAUTH_TX_TTL_SECONDS)
}

export function readOAuthTxCookie(req: MedusaRequest): OAuthTxPayload | null {
  const raw = readCookie(req, MCP_OAUTH_TX_COOKIE)
  return verifyOAuthTxToken(raw)
}

export function clearOAuthTxCookie(req: MedusaRequest, res: MedusaResponse): void {
  setIframeSafeCookie(req, res, MCP_OAUTH_TX_COOKIE, "", 0)
}
