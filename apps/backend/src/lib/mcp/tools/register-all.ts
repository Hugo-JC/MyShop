import type { McpServer } from "@modelcontextprotocol/server"
import { registerCatalogTools } from "./catalog"
import { registerDiscountTools } from "./discounts"
import type { McpToolEnv } from "./helper"
import { registerInventoryTools } from "./inventory"
import { registerMediaTools } from "./media"
import { registerNotificationTools } from "./notifications"
import { registerOrderTools } from "./orders"
import { registerStoreTools } from "./stores"
import { registerThemeTools } from "./themes"

export function registerAllMcpTools(server: McpServer, env: McpToolEnv) {
  registerStoreTools(server, env)
  registerCatalogTools(server, env)
  registerInventoryTools(server, env)
  registerOrderTools(server, env)
  registerDiscountTools(server, env)
  registerThemeTools(server, env)
  registerMediaTools(server, env)
  registerNotificationTools(server, env)
}
