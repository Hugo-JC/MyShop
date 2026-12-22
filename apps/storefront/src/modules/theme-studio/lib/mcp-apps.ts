export type McpAppId =
  | "chatgpt"
  | "claude"
  | "cursor"
  | "vscode"
  | "n8n"
  | "custom"

export type McpAppDefinition = {
  id: McpAppId
  name: string
  monogram: string
  blurb: string
  where: string
  steps: string[]
}

export const MCP_APPS: McpAppDefinition[] = [
  {
    id: "chatgpt",
    name: "ChatGPT",
    monogram: "CG",
    blurb: "Conectores personalizados para consultar produtos e criar carrinhos.",
    where: "Definições → Conectores → Adicionar conector personalizado",
    steps: [
      "Abra as Definições do ChatGPT e entre em Conectores.",
      "Escolha Adicionar conector personalizado.",
      "Cole o endereço MCP da loja e confirme a ligação.",
    ],
  },
  {
    id: "claude",
    name: "Claude",
    monogram: "CL",
    blurb: "Liga o Claude à loja para pesquisar catálogo e preparar encomendas.",
    where: "Definições → Conectores → Adicionar conector personalizado",
    steps: [
      "Abra as Definições do Claude e entre em Conectores.",
      "Escolha Adicionar conector personalizado.",
      "Cole o endereço MCP da loja e guarde o conector.",
    ],
  },
  {
    id: "cursor",
    name: "Cursor",
    monogram: "CR",
    blurb: "Servidor MCP remoto disponível em todos os projetos do editor.",
    where: "Settings → MCP → Add new MCP server",
    steps: [
      "Abra Settings → MCP no Cursor.",
      "Escolha Add new MCP server.",
      "Selecione o tipo HTTP e cole o endereço MCP da loja.",
    ],
  },
  {
    id: "vscode",
    name: "VS Code",
    monogram: "VS",
    blurb: "Adiciona o servidor MCP da loja ao Chat do VS Code.",
    where: "Paleta de comandos → MCP: Add Server",
    steps: [
      "Abra a paleta de comandos e escolha MCP: Add Server.",
      "Selecione HTTP como transporte.",
      "Cole o endereço MCP da loja e confirme.",
    ],
  },
  {
    id: "n8n",
    name: "n8n",
    monogram: "N8",
    blurb: "Automatiza a loja em fluxos com o nó MCP Client Tool.",
    where: "Editor de fluxos → nó MCP Client Tool",
    steps: [
      "Adicione o nó MCP Client Tool ao fluxo.",
      "Em Endpoint, cole o endereço MCP da loja.",
      "Guarde o nó e execute o fluxo para testar.",
    ],
  },
  {
    id: "custom",
    name: "Outro cliente MCP",
    monogram: "MC",
    blurb: "Qualquer assistente ou aplicação com suporte a MCP por HTTP.",
    where: "Configuração de servidores MCP do seu cliente",
    steps: [
      "Abra a configuração de servidores MCP do seu cliente.",
      "Adicione um servidor remoto por HTTP.",
      "Cole o endereço MCP da loja e ative o servidor.",
    ],
  },
]

export const MCP_APP_IDS = MCP_APPS.map((app) => app.id)

export function isMcpAppId(value: unknown): value is McpAppId {
  return typeof value === "string" && (MCP_APP_IDS as string[]).includes(value)
}

export function getMcpApp(id: McpAppId): McpAppDefinition {
  return MCP_APPS.find((app) => app.id === id) ?? MCP_APPS[MCP_APPS.length - 1]
}

export type ConnectedMcpApp = {
  appId: McpAppId
  connectedAt: string
}

export type McpToolSummary = {
  name: string
  description: string
}

export type McpServerStatus = {
  online: boolean
  checkedAt: string
  protocolVersion?: string
  serverName?: string
  serverVersion?: string
  tools: McpToolSummary[]
  error?: string
}

export const MCP_APPS_COOKIE = "_mystore_mcp_apps"
export const MCP_TENANT_HEADER = "x-mystore-tenant"
