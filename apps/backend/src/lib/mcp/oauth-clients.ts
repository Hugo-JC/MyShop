import type { MedusaContainer } from "@medusajs/framework/types"
import { MCP_MODULE } from "../../modules/mcp"
import McpModuleService from "../../modules/mcp/service"
import { fetchCimdClientMetadata, isCimdClientId } from "./cimd"
import { normalizeStringArray } from "./constants"

export type ResolvedOAuthClient = {
  client_id: string
  client_name: string
  registration_type: "cimd" | "dcr" | "static"
  redirect_uris: string[]
  logo_uri: string | null
  client_uri: string | null
  is_blocked: boolean
}

const CIMD_REFRESH_MS = 60 * 60 * 1000

export async function resolveOAuthClient(
  container: MedusaContainer,
  clientId: string
): Promise<ResolvedOAuthClient | null> {
  const mcpService = container.resolve<McpModuleService>(MCP_MODULE)
  const existingRows = await mcpService.listMcpOauthClients(
    { client_id: clientId },
    { take: 1 }
  )
  const existing = existingRows[0]

  if (existing) {
    if (existing.is_blocked) {
      return null
    }
    const isStaleCimd =
      existing.registration_type === "cimd" &&
      (!existing.metadata_fetched_at ||
        Date.now() - new Date(existing.metadata_fetched_at).getTime() > CIMD_REFRESH_MS)
    if (!isStaleCimd) {
      return {
        client_id: existing.client_id,
        client_name: existing.client_name,
        registration_type: existing.registration_type,
        redirect_uris: normalizeStringArray(existing.redirect_uris),
        logo_uri: existing.logo_uri ?? null,
        client_uri: existing.client_uri ?? null,
        is_blocked: existing.is_blocked,
      }
    }
  }

  if (!isCimdClientId(clientId)) {
    return null
  }

  const fetched = await fetchCimdClientMetadata(clientId).catch(() => null)
  if (!fetched) {
    if (existing) {
      return {
        client_id: existing.client_id,
        client_name: existing.client_name,
        registration_type: existing.registration_type,
        redirect_uris: normalizeStringArray(existing.redirect_uris),
        logo_uri: existing.logo_uri ?? null,
        client_uri: existing.client_uri ?? null,
        is_blocked: existing.is_blocked,
      }
    }
    return null
  }

  if (existing) {
    const updated = await mcpService.updateMcpOauthClients({
      id: existing.id,
      client_name: fetched.client_name,
      redirect_uris: fetched.redirect_uris as unknown as Record<string, unknown>,
      logo_uri: fetched.logo_uri ?? null,
      client_uri: fetched.client_uri ?? null,
      metadata_fetched_at: new Date(),
    })
    return {
      client_id: updated.client_id,
      client_name: updated.client_name,
      registration_type: updated.registration_type,
      redirect_uris: normalizeStringArray(updated.redirect_uris),
      logo_uri: updated.logo_uri ?? null,
      client_uri: updated.client_uri ?? null,
      is_blocked: updated.is_blocked,
    }
  }

  const created = await mcpService.createMcpOauthClients({
    client_id: fetched.client_id,
    registration_type: "cimd",
    client_name: fetched.client_name,
    redirect_uris: fetched.redirect_uris as unknown as Record<string, unknown>,
    logo_uri: fetched.logo_uri ?? null,
    client_uri: fetched.client_uri ?? null,
    metadata_fetched_at: new Date(),
    is_blocked: false,
  })
  return {
    client_id: created.client_id,
    client_name: created.client_name,
    registration_type: created.registration_type,
    redirect_uris: normalizeStringArray(created.redirect_uris),
    logo_uri: created.logo_uri ?? null,
    client_uri: created.client_uri ?? null,
    is_blocked: created.is_blocked,
  }
}
