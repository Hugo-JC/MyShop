import { Module } from "@medusajs/framework/utils"
import McpModuleService from "./service"

export const MCP_MODULE = "mcp"

export default Module(MCP_MODULE, {
  service: McpModuleService,
})
