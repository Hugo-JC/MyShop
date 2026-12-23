import type { MedusaContainer } from "@medusajs/framework/types"
import { McpServer } from "@modelcontextprotocol/server"
import type { AuthenticatedMcpPrincipal } from "./auth"
import { registerMcpPrompts } from "./prompts"
import { registerMcpResources } from "./resources"
import { registerAllMcpTools } from "./tools/register-all"

export type CreateMyshopMcpServerInput = {
  container: MedusaContainer
  principal: AuthenticatedMcpPrincipal
  clientIp?: string | null
}

export function createMyshopMcpServer(
  input: CreateMyshopMcpServerInput
): McpServer {
  const server = new McpServer(
    {
      name: "myshop-angola-mcp",
      version: "1.0.0",
    },
    {
      capabilities: {
        tools: {},
        resources: {},
        prompts: {},
      },
      instructions:
        "Servidor MCP remoto multi-loja da MyShop. Antes de alterar dados, confirme a loja ativa com get_merchant_context ou switch_active_store. Exclusoes, publicacoes de tema, descontos acima do limite, alteracoes de dominio e operacoes financeiras exigem confirmacao humana em Definicoes -> Autorizacoes MCP.",
    }
  )

  registerAllMcpTools(server, {
    container: input.container,
    principal: input.principal,
    clientIp: input.clientIp ?? null,
  })
  registerMcpResources(server, input.container, input.principal)
  registerMcpPrompts(server)

  return server
}
