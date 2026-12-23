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
    blurb: "Conectores personalizados para gerir produtos, encomendas e temas.",
    where: "Definições → Conectores → Adicionar conector personalizado",
    steps: [
      "Ative as lojas permitidas em Autorizações MCP.",
      "No ChatGPT, abra Definições → Conectores e escolha Adicionar conector personalizado.",
      "Cole o endereço MCP da loja e confirme a ligação.",
      "Aprove no browser as lojas e permissões que quer autorizar.",
    ],
  },
  {
    id: "claude",
    name: "Claude",
    monogram: "CL",
    blurb: "Ligue o Claude à loja para consultar catálogo e preparar encomendas.",
    where: "Definições → Conectores → Adicionar conector personalizado",
    steps: [
      "Ative as lojas permitidas em Autorizações MCP.",
      "No Claude, abra Definições → Conectores e escolha Adicionar conector personalizado.",
      "Cole o endereço MCP da loja e guarde o conector.",
      "Conclua o login OAuth para escolher as lojas autorizadas.",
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
      "Escolha Add new MCP server e selecione o tipo HTTP.",
      "Cole o endereço MCP da loja e confirme.",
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

const CLIENT_MATCHERS: Array<{ id: McpAppId; pattern: RegExp }> = [
  { id: "chatgpt", pattern: /chatgpt|openai/i },
  { id: "claude", pattern: /claude|anthropic/i },
  { id: "cursor", pattern: /cursor/i },
  { id: "vscode", pattern: /vs ?code|visual studio|copilot/i },
  { id: "n8n", pattern: /n8n/i },
]

export function resolveMcpAppId(clientName?: string | null): McpAppId {
  if (!clientName) return "custom"
  return CLIENT_MATCHERS.find(({ pattern }) => pattern.test(clientName))?.id ?? "custom"
}

export type McpServerStatus = {
  enabled: boolean
  server_name: string
  server_version: string
  protocol_version: string
  mcp_url: string
  oauth_issuer: string
  tools: Array<{ name: string; title: string | null; description: string }>
}

export type McpGrantLike = {
  id: string
  grant_type: string
  client_name: string
  created_at: string
  last_used_at?: string | null
  expires_at?: string | null
  revoked_at?: string | null
}

export type McpStoreAccessMode = "full" | "read_only" | "disabled"

export type McpStoreAuthorization = {
  enabled: boolean
  access_mode: McpStoreAccessMode
}

export type McpStoreRow = {
  id: string
  name: string
  slug: string
  authorization: McpStoreAuthorization
}

export function storeAccessLabel(auth: McpStoreAuthorization): string {
  if (!auth.enabled) return "Sem acesso das IAs"
  return auth.access_mode === "read_only" ? "Só leitura" : "Leitura e escrita"
}

/** Broadcasts grant or authorization changes so the sidebar refreshes right away. */
export const MCP_CHANGED_EVENT = "myshop:mcp-changed"

export function notifyMcpChanged() {
  if (typeof window === "undefined") return
  window.dispatchEvent(new Event(MCP_CHANGED_EVENT))
}

export type ConnectedMcpApp = {
  appId: McpAppId
  grantId: string
  clientName: string
  grantType: string
  connectedAt: string
  lastUsedAt: string | null
}

export function isGrantActive(grant: McpGrantLike, now = Date.now()): boolean {
  if (grant.revoked_at) return false
  if (grant.expires_at) {
    const expires = new Date(grant.expires_at).getTime()
    if (!Number.isNaN(expires) && expires <= now) return false
  }
  return true
}

export function toConnectedApps(grants: McpGrantLike[]): ConnectedMcpApp[] {
  return grants
    .filter((grant) => isGrantActive(grant))
    .map((grant) => ({
      appId: resolveMcpAppId(grant.client_name),
      grantId: grant.id,
      clientName: grant.client_name,
      grantType: grant.grant_type,
      connectedAt: grant.created_at,
      lastUsedAt: grant.last_used_at ?? null,
    }))
}
