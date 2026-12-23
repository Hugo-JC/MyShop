import { MedusaService } from "@medusajs/framework/utils"
import { McpAuditLog } from "./models/mcp-audit-log"
import { McpClientGrant } from "./models/mcp-client-grant"
import { McpOauthAuthCode } from "./models/mcp-oauth-auth-code"
import { McpOauthClient } from "./models/mcp-oauth-client"
import { McpPendingAction } from "./models/mcp-pending-action"
import { McpStoreAuthorization } from "./models/mcp-store-authorization"

class McpModuleService extends MedusaService({
  McpStoreAuthorization,
  McpOauthClient,
  McpOauthAuthCode,
  McpClientGrant,
  McpPendingAction,
  McpAuditLog,
}) {}

export default McpModuleService
