import { toast } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { useEffect, useMemo, useState } from "react"
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Code,
  Copy,
  Globe2,
  Info,
  Link2,
  Lock,
  MessageCircle,
  Monitor,
  RefreshCw,
  ShieldCheck,
  Store,
} from "../../../components/icons"
import { PageHeader } from "../../../components/shared/page-header"
import { ResourceCard } from "../../../components/shared/resource-card"
import { StatusBadge } from "../../../components/shared/status-badge"
import { Button } from "../../../components/ui/button"
import {
  navigateAdmin,
  readActiveStoreId,
  subscribeActiveStoreChange,
} from "../../../lib/active-store"
import { sdk } from "../../../lib/client"

type GuideTab = "chatgpt" | "claude" | "json"

type StoreAuthRow = {
  id: string
  name: string
  slug: string
  status: string
  authorization: {
    enabled: boolean
    access_mode: "full" | "read_only" | "disabled"
  }
}

type StoresResponse = {
  mcp_url: string
  oauth_issuer: string
  stores: StoreAuthRow[]
}

const MCP_AUTH_ROUTE = "/app/settings/mcp-authorizations"

function copyToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    return navigator.clipboard
      .writeText(text)
      .then(() => true)
      .catch(() => fallbackCopy(text))
  }
  return Promise.resolve(fallbackCopy(text))
}

function fallbackCopy(text: string): boolean {
  try {
    const area = document.createElement("textarea")
    area.value = text
    area.setAttribute("readonly", "")
    area.style.position = "fixed"
    area.style.opacity = "0"
    document.body.appendChild(area)
    area.select()
    const ok = document.execCommand("copy")
    document.body.removeChild(area)
    return ok
  } catch {
    return false
  }
}

const CopyButton = ({
  value,
  label = "Copiar",
  copiedLabel = "Copiado",
  variant = "secondary",
  size = "sm",
}: {
  value: string
  label?: string
  copiedLabel?: string
  variant?: "primary" | "secondary" | "outline" | "ghost"
  size?: "sm" | "md"
}) => {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    const ok = await copyToClipboard(value)
    if (!ok) {
      toast.error("Não foi possível copiar automaticamente. Seleciona e copia o texto.")
      return
    }
    setCopied(true)
    toast.success("Copiado para a área de transferência")
    window.setTimeout(() => setCopied(false), 1800)
  }

  return (
    <Button variant={variant} size={size} onClick={handleCopy}>
      {copied ? (
        <Check className="h-3.5 w-3.5" />
      ) : (
        <Copy className="h-3.5 w-3.5" />
      )}
      {copied ? copiedLabel : label}
    </Button>
  )
}

const StepRow = ({
  step,
  title,
  description,
  children,
}: {
  step: number
  title: string
  description: string
  children?: React.ReactNode
}) => (
  <div className="flex gap-3.5 py-3.5 first:pt-0 last:pb-0">
    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--myshop-surface-tonal)] text-[12px] font-semibold text-[var(--myshop-text-strong)] tabular-nums">
      {step}
    </span>
    <div className="min-w-0 flex-1 space-y-2">
      <div>
        <h3 className="text-[13.5px] font-semibold text-[var(--myshop-text-strong)]">
          {title}
        </h3>
        <p className="mt-0.5 text-[13px] leading-5 text-[var(--fg-subtle)]">
          {description}
        </p>
      </div>
      {children}
    </div>
  </div>
)

const CodeSnippet = ({
  title,
  code,
}: {
  title: string
  code: string
}) => (
  <div className="overflow-hidden rounded-[12px] border border-[var(--border-base)] bg-[var(--bg-subtle)]">
    <div className="flex items-center justify-between gap-2 border-b border-[var(--border-base)] px-3.5 py-2">
      <span className="text-[12px] font-medium text-[var(--fg-subtle)]">{title}</span>
      <CopyButton value={code} label="Copiar JSON" size="sm" variant="ghost" />
    </div>
    <pre className="overflow-x-auto p-3.5 font-mono text-[12px] leading-5 text-[var(--fg-base)]">
      <code>{code}</code>
    </pre>
  </div>
)

const ConnectMcpPage = () => {
  const [activeTab, setActiveTab] = useState<GuideTab>("chatgpt")
  const [activeStoreId, setActiveStoreId] = useState(() =>
    typeof window !== "undefined" ? readActiveStoreId() : ""
  )

  useEffect(() => {
    if (typeof window === "undefined") return
    return subscribeActiveStoreChange((storeId) => setActiveStoreId(storeId))
  }, [])

  const storesQuery = useQuery({
    queryKey: ["myshop-mcp-connect-info"],
    queryFn: () => sdk.client.fetch<StoresResponse>("/admin/mystore/mcp/stores"),
    retry: 1,
  })

  const fallbackOrigin =
    typeof window !== "undefined" ? window.location.origin.replace(/\/+$/, "") : ""
  const isFromBackend = Boolean(storesQuery.data?.mcp_url)
  const mcpUrl = (storesQuery.data?.mcp_url || `${fallbackOrigin}/mcp`).replace(
    /\/+$/,
    ""
  )
  const issuerUrl = (
    storesQuery.data?.oauth_issuer || fallbackOrigin
  ).replace(/\/+$/, "")

  const protectedResourceUrl = `${issuerUrl}/.well-known/oauth-protected-resource`
  const authorizationServerUrl = `${issuerUrl}/.well-known/oauth-authorization-server`

  const stores = storesQuery.data?.stores ?? []
  const enabledStores = useMemo(
    () =>
      stores.filter(
        (store) =>
          store.authorization.enabled &&
          store.authorization.access_mode !== "disabled"
      ),
    [stores]
  )
  const currentStore = useMemo(() => {
    if (!stores.length) return null
    return (
      stores.find((store) => store.id === activeStoreId) ??
      enabledStores[0] ??
      stores[0]
    )
  }, [activeStoreId, enabledStores, stores])

  const exampleSlug = currentStore?.slug || "minha-loja"

  const claudeDesktopSnippet = useMemo(
    () =>
      JSON.stringify(
        {
          mcpServers: {
            myshop: {
              command: "npx",
              args: [
                "-y",
                "mcp-remote",
                mcpUrl,
                "--header",
                "Authorization: Bearer <COLOQUE_AQUI_A_SUA_CHAVE_MCP>",
              ],
            },
          },
        },
        null,
        2
      ),
    [mcpUrl]
  )

  const cursorSnippet = useMemo(
    () =>
      JSON.stringify(
        {
          mcpServers: {
            myshop: {
              type: "streamable-http",
              url: mcpUrl,
              headers: {
                Authorization: "Bearer <COLOQUE_AQUI_A_SUA_CHAVE_MCP>",
              },
            },
          },
        },
        null,
        2
      ),
    [mcpUrl]
  )

  const copilotSnippet = useMemo(
    () =>
      JSON.stringify(
        {
          servers: {
            myshop: {
              type: "http",
              url: mcpUrl,
              headers: {
                Authorization: "Bearer <COLOQUE_AQUI_A_SUA_CHAVE_MCP>",
              },
            },
          },
        },
        null,
        2
      ),
    [mcpUrl]
  )

  const promptExamples = [
    `Qual é a minha loja ativa e quais são os 5 produtos mais recentes?`,
    `Muda para a loja ${exampleSlug} e mostra as encomendas pendentes de hoje.`,
    `Na loja ${exampleSlug}, cria uma camisola preta em rascunho a 12.500 Kz.`,
    `Aplica um rascunho de tema na loja ${exampleSlug} e prepara o pedido de publicação.`,
  ]

  const isLocalHost =
    mcpUrl.includes("localhost") || mcpUrl.includes("127.0.0.1")

  const statusBadge = storesQuery.isLoading ? (
    <StatusBadge tone="neutral">A verificar lojas...</StatusBadge>
  ) : storesQuery.isError ? (
    <StatusBadge tone="orange" dot>
      Backend offline
    </StatusBadge>
  ) : enabledStores.length > 0 ? (
    <StatusBadge tone="green" dot>
      {enabledStores.length}{" "}
      {enabledStores.length === 1 ? "loja ativa" : "lojas ativas"}
    </StatusBadge>
  ) : (
    <StatusBadge tone="orange" dot>
      Nenhuma loja ativa
    </StatusBadge>
  )

  return (
    <div className="mx-auto flex w-full max-w-[1040px] flex-col gap-5 pb-12">
      <PageHeader
        title="Conectar MCP"
        subtitle="Liga o ChatGPT, o Claude ou outros agentes de IA às tuas lojas através do link MCP personalizado."
        icon={<Link2 className="h-4 w-4" />}
        badge={statusBadge}
        secondaryActions={
          <Button
            variant="secondary"
            size="sm"
            onClick={() => storesQuery.refetch()}
            disabled={storesQuery.isFetching}
          >
            <RefreshCw
              className={`h-3.5 w-3.5${storesQuery.isFetching ? " animate-spin" : ""}`}
            />
            Atualizar
          </Button>
        }
        primaryAction={
          <Button
            variant="primary"
            size="sm"
            onClick={() => navigateAdmin(MCP_AUTH_ROUTE)}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Gerir autorizações
          </Button>
        }
      />

      {storesQuery.isError && (
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-[14px] border border-[var(--tag-orange-border)] bg-[var(--tag-orange-bg)] px-4 py-3 text-[var(--tag-orange-text)]">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="text-[13px] leading-5">
              <p className="font-semibold">
                Não foi possível ler a configuração ativa do servidor MCP.
              </p>
              <p className="opacity-90">
                O link abaixo usa o endereço atual do painel como referência. Assim
                que o backend e a base de dados estiverem ligados, confirma o URL
                público e ativa pelo menos uma loja em Autorizações MCP.
              </p>
            </div>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => storesQuery.refetch()}
          >
            Tentar novamente
          </Button>
        </div>
      )}

      {!storesQuery.isLoading && !storesQuery.isError && enabledStores.length === 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[var(--tag-orange-border)] bg-[var(--tag-orange-bg)] px-4 py-3 text-[var(--tag-orange-text)]">
          <div className="flex items-start gap-2.5">
            <Store className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="text-[13px] leading-5">
              <p className="font-semibold">Ativa uma loja antes de ligar a IA</p>
              <p className="opacity-90">
                Por segurança, nenhuma loja está exposta ao MCP até ligares o
                interruptor em Autorizações MCP.
              </p>
            </div>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigateAdmin(MCP_AUTH_ROUTE)}
          >
            Ativar loja
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      )}

      <div className="flex items-start gap-2.5 rounded-[14px] border border-[var(--border-base)] bg-[var(--bg-subtle)] px-4 py-3 text-[13px] leading-5 text-[var(--fg-subtle)]">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--fg-interactive)]" />
        <p>
          <strong className="font-semibold text-[var(--myshop-text-strong)]">
            Ligação normal: sem criar chave nem editar ficheiros.
          </strong>{" "}
          Em clientes que suportam servidores MCP remotos, basta adicionar este
          endereço, iniciar sessão no browser e aprovar as permissões. Se uma
          ligação antiga só tiver acesso de leitura, revoga-a em{" "}
          <button
            type="button"
            className="font-semibold text-[var(--fg-interactive)] underline"
            onClick={() => navigateAdmin(MCP_AUTH_ROUTE)}
          >
            Autorizações MCP
          </button>{" "}
          e volta a ligar o MyShop no cliente; permissões concedidas antes não
          são ampliadas sem novo consentimento.
        </p>
      </div>

      <ResourceCard
        title="Link MCP personalizado"
        description="Este endereço é a única configuração necessária nos clientes com suporte a MCP remoto e OAuth. Não precisas de gerar/copiar uma chave."
        action={
          <StatusBadge tone={isFromBackend ? "green" : "neutral"}>
            {isFromBackend ? "URL do servidor" : "Derivado do host atual"}
          </StatusBadge>
        }
      >
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-2.5 rounded-[12px] border border-[var(--border-base)] bg-[var(--bg-subtle)] px-3.5 py-2.5">
              <Globe2 className="h-4 w-4 shrink-0 text-[var(--fg-subtle)]" />
              <code className="truncate font-mono text-[13px] font-medium text-[var(--myshop-text-strong)]">
                {mcpUrl}
              </code>
            </div>
            <CopyButton value={mcpUrl} label="Copiar link MCP" variant="primary" size="md" />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-[12px] bg-[var(--myshop-surface-subtle)] p-3.5">
              <p className="text-[11.5px] font-medium text-[var(--fg-subtle)]">
                Transporte
              </p>
              <p className="mt-1 text-[13.5px] font-semibold text-[var(--myshop-text-strong)]">
                Streamable HTTP
              </p>
            </div>
            <div className="rounded-[12px] bg-[var(--myshop-surface-subtle)] p-3.5">
              <p className="text-[11.5px] font-medium text-[var(--fg-subtle)]">
                Autenticação
              </p>
              <p className="mt-1 text-[13.5px] font-semibold text-[var(--myshop-text-strong)]">
                OAuth 2.1 + PKCE S256
              </p>
            </div>
            <div className="rounded-[12px] bg-[var(--myshop-surface-subtle)] p-3.5">
              <p className="text-[11.5px] font-medium text-[var(--fg-subtle)]">
                Chave técnica (PAT)
              </p>
              <p className="mt-1 font-mono text-[13px] font-semibold text-[var(--myshop-text-strong)]">
                msmcp_live_...
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 border-t border-[var(--border-base)] pt-3.5 md:grid-cols-2">
            <div className="flex items-center justify-between gap-2 rounded-[10px] border border-[var(--border-base)] px-3 py-2">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-[var(--fg-subtle)]">
                  OAuth Protected Resource
                </p>
                <p className="truncate font-mono text-[11.5px] text-[var(--fg-base)]">
                  {protectedResourceUrl}
                </p>
              </div>
              <CopyButton value={protectedResourceUrl} label="Copiar" variant="ghost" />
            </div>
            <div className="flex items-center justify-between gap-2 rounded-[10px] border border-[var(--border-base)] px-3 py-2">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-[var(--fg-subtle)]">
                  OAuth Authorization Server
                </p>
                <p className="truncate font-mono text-[11.5px] text-[var(--fg-base)]">
                  {authorizationServerUrl}
                </p>
              </div>
              <CopyButton value={authorizationServerUrl} label="Copiar" variant="ghost" />
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-[12px] bg-[var(--myshop-surface-subtle)] px-3.5 py-2.5 text-[12.5px] leading-5 text-[var(--fg-subtle)]">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--fg-subtle)]" />
            <p>
              No cliente MCP (incluindo GitHub Copilot App e VS Code), usa sempre
              o endereço completo terminado em{" "}
              <code className="font-mono font-semibold text-[var(--myshop-text-strong)]">
                /mcp
              </code>
              . Abrir esse link diretamente no browser devolve HTTP 405 porque o
              servidor aceita apenas{" "}
              <code className="font-mono font-semibold text-[var(--myshop-text-strong)]">
                POST /mcp
              </code>{" "}
              — isso é o comportamento normal.
            </p>
          </div>

          {isLocalHost && (
            <div className="flex items-start gap-2.5 rounded-[12px] bg-[var(--tag-blue-bg)] px-3.5 py-2.5 text-[12.5px] leading-5 text-[var(--tag-blue-text)]">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <p>
                Estás a abrir o painel em endereço local. O ChatGPT e o Claude na
                web precisam de um link <strong>HTTPS público</strong> — no teu PC,
                usa um túnel (por exemplo Cloudflare Tunnel ou ngrok) a apontar
                para a porta do backend e define esse URL público na configuração
                do servidor MCP.
              </p>
            </div>
          )}
        </div>
      </ResourceCard>

      <ResourceCard
        title="Tutorial passo a passo"
        description="Escolhe o cliente de IA que queres ligar à tua loja."
        noPadding
      >
        <div
          className="flex flex-wrap gap-1.5 border-b border-[var(--border-base)] px-5 py-3"
          role="tablist"
          aria-label="Clientes de IA"
        >
          {(
            [
              { id: "chatgpt", label: "ChatGPT", Icon: MessageCircle },
              { id: "claude", label: "Claude", Icon: Monitor },
              { id: "json", label: "Cursor / CLI / JSON", Icon: Code },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = activeTab === id
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(id)}
                className={`inline-flex items-center gap-1.5 rounded-[10px] px-3 py-1.5 text-[13px] font-medium transition-colors cursor-pointer ${
                  active
                    ? "bg-[var(--myshop-surface-tonal)] text-[var(--myshop-text-strong)]"
                    : "text-[var(--fg-subtle)] hover:bg-[var(--bg-subtle-hover)] hover:text-[var(--fg-base)]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            )
          })}
        </div>

        <div className="p-5">
          {activeTab === "chatgpt" && (
            <div className="divide-y divide-[var(--border-base)]">
              <StepRow
                step={1}
                title="Ativa as lojas permitidas"
                description="Abre Definições → Autorizações MCP e liga o interruptor apenas nas lojas que o ChatGPT pode gerir. Podes revogar ou desligar cada loja quando quiseres."
              >
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => navigateAdmin(MCP_AUTH_ROUTE)}
                >
                  Abrir Autorizações MCP
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </StepRow>
              <StepRow
                step={2}
                title="Adiciona um conector MCP personalizado no ChatGPT"
                description="No ChatGPT, abre as definições de Connectors / Apps (MCP), ativa o modo de programador se necessário e escolhe adicionar um novo servidor MCP remoto personalizado."
              />
              <StepRow
                step={3}
                title="Cola o URL MCP e escolhe OAuth"
                description="Usa o endereço abaixo no campo de URL do servidor. O servidor publica automaticamente os metadados OAuth 2.1 + PKCE S256."
              >
                <div className="flex flex-wrap items-center gap-2">
                  <code className="rounded-[8px] border border-[var(--border-base)] bg-[var(--bg-subtle)] px-2.5 py-1 font-mono text-[12.5px] text-[var(--myshop-text-strong)]">
                    {mcpUrl}
                  </code>
                  <CopyButton value={mcpUrl} label="Copiar URL" size="sm" />
                </div>
              </StepRow>
              <StepRow
                step={4}
                title="Aprova as lojas no ecrã de consentimento"
                description="O browser abre o login normal do MyShop. Depois, confirma as lojas e as permissões pedidas; o cliente recebe e renova as credenciais automaticamente. Não precisas de criar uma chave nem editar JSON."
              />
            </div>
          )}

          {activeTab === "claude" && (
            <div className="flex flex-col gap-5">
              <div className="divide-y divide-[var(--border-base)]">
                <StepRow
                  step={1}
                  title="Claude na Web (Custom Connector com OAuth)"
                  description="Vai a Settings → Connectors → Add custom connector, cola o link MCP abaixo e conclui o login OAuth no browser para escolher as lojas autorizadas."
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="rounded-[8px] border border-[var(--border-base)] bg-[var(--bg-subtle)] px-2.5 py-1 font-mono text-[12.5px] text-[var(--myshop-text-strong)]">
                      {mcpUrl}
                    </code>
                    <CopyButton value={mcpUrl} label="Copiar URL" size="sm" />
                  </div>
                </StepRow>
                <StepRow
                  step={2}
                  title="Claude Desktop (opcional, com chave PAT)"
                  description="Este é um método técnico avançado para clientes sem suporte a OAuth remoto. Para clientes com OAuth, usa a ligação normal acima: não é necessário gerar uma chave nem editar configuração."
                >
                  <CodeSnippet
                    title="claude_desktop_config.json"
                    code={claudeDesktopSnippet}
                  />
                </StepRow>
              </div>
            </div>
          )}

          {activeTab === "json" && (
            <div className="divide-y divide-[var(--border-base)]">
              <StepRow
                step={1}
                title="Método técnico avançado: gera uma chave Bearer (PAT)"
                description="Vai a Autorizações MCP → Clientes e Chaves, escolhe as lojas permitidas, a validade (30, 90 ou 365 dias) e os escopos. A chave msmcp_live_... aparece uma única vez."
              >
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => navigateAdmin(MCP_AUTH_ROUTE)}
                >
                  Gerar chave Bearer
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </StepRow>
              <StepRow
                step={2}
                title="Cola esta configuração no teu cliente MCP"
                description="Substitui <COLOQUE_AQUI_A_SUA_CHAVE_MCP> pela chave real e confirma que o URL termina em /mcp. Nunca partilhes essa chave em ficheiros públicos ou repositórios Git."
              >
                <div className="flex flex-col gap-3">
                  <CodeSnippet title="GitHub Copilot / VS Code (.vscode/mcp.json)" code={copilotSnippet} />
                  <CodeSnippet title="Cursor / outros clientes (mcp.json)" code={cursorSnippet} />
                </div>
              </StepRow>
              <StepRow
                step={3}
                title="Header HTTP manual (CLI ou automações)"
                description="Para clientes que pedem cabeçalhos manualmente, usa transporte Streamable HTTP e o header Authorization."
              >
                <code className="block rounded-[10px] border border-[var(--border-base)] bg-[var(--bg-subtle)] px-3.5 py-2 font-mono text-[12px] text-[var(--fg-base)]">
                  Authorization: Bearer &lt;COLOQUE_AQUI_A_SUA_CHAVE_MCP&gt;
                </code>
              </StepRow>
            </div>
          )}
        </div>
      </ResourceCard>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <ResourceCard
          title="Prompts prontos para testar"
          description="Cola uma destas frases depois de ligares o agente."
        >
          <div className="flex flex-col gap-2.5">
            {promptExamples.map((prompt) => (
              <div
                key={prompt}
                className="flex items-start justify-between gap-2.5 rounded-[12px] border border-[var(--border-base)] bg-[var(--bg-subtle)] px-3.5 py-2.5"
              >
                <p className="text-[13px] leading-5 text-[var(--fg-base)]">
                  &ldquo;{prompt}&rdquo;
                </p>
                <CopyButton
                  value={prompt}
                  label="Copiar"
                  variant="ghost"
                  size="sm"
                />
              </div>
            ))}
          </div>
        </ResourceCard>

        <ResourceCard
          title="Segurança e limites ativos"
          description="A IA pode ajudar na gestão diária mantendo o controlo contigo."
          action={
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigateAdmin(MCP_AUTH_ROUTE)}
            >
              Configurar
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          }
        >
          <ul className="flex flex-col gap-3 text-[13px] leading-5 text-[var(--fg-subtle)]">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--tag-green-icon)]" />
              <span>
                <strong className="font-medium text-[var(--myshop-text-strong)]">
                  Troca de loja por conversa:
                </strong>{" "}
                o agente só pode mudar para lojas que ativaste em Autorizações
                MCP.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[var(--tag-orange-icon)]" />
              <span>
                <strong className="font-medium text-[var(--myshop-text-strong)]">
                  Aprovação em 2 passos:
                </strong>{" "}
                exclusões, alterações financeiras, descontos acima do limite e
                publicação de tema ficam pendentes para aprovares no painel.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--fg-interactive)]" />
              <span>
                <strong className="font-medium text-[var(--myshop-text-strong)]">
                  Revogação imediata:
                </strong>{" "}
                desligar uma loja ou revogar uma sessão corta o acesso na hora,
                com registo completo na auditoria.
              </span>
            </li>
          </ul>
        </ResourceCard>
      </div>
    </div>
  )
}

export default ConnectMcpPage
