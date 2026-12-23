import {
  getMcpApp,
  type ConnectedMcpApp,
  type McpAppId,
  type McpServerStatus,
} from "../../lib/mcp-apps"
import {
  AlertTriangle,
  Cable,
  ChevronRight,
  Plug,
  Plus,
  RefreshCw,
  ShieldCheck,
  Unplug,
} from "../icons"
import CopyButton from "./copy-button"
import McpAppLogo from "./mcp-app-logo"

type AppsViewProps = {
  mcpUrl: string
  status: McpServerStatus | null
  isChecking: boolean
  statusError: boolean
  enabledStores: number
  totalStores: number
  connectedApps: ConnectedMcpApp[]
  busyGrantId: string | null
  onOpenConnect: (appId?: McpAppId) => void
  onRefresh: () => void
  onManageAuth: () => void
  onRevoke: (grantId: string) => void
}

function formatConnectedAt(iso: string) {
  try {
    return new Intl.DateTimeFormat("pt-PT", {
      day: "2-digit",
      month: "short",
    }).format(new Date(iso))
  } catch {
    return "agora"
  }
}

function StatusPill({
  status,
  isChecking,
  statusError,
}: {
  status: McpServerStatus | null
  isChecking: boolean
  statusError: boolean
}) {
  if (isChecking) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--tag-neutral-bg)] px-2.5 py-1 text-[11px] font-medium text-[var(--tag-neutral-text)]">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--tag-neutral-icon)]" />
        A verificar
      </span>
    )
  }
  if (statusError) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--tag-red-bg)] px-2.5 py-1 text-[11px] font-medium text-[var(--tag-red-text)]">
        <span className="h-1.5 w-1.5 rounded-full bg-[var(--tag-red-icon)]" />
        Sem resposta
      </span>
    )
  }
  if (status?.enabled) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--tag-green-bg)] px-2.5 py-1 text-[11px] font-medium text-[var(--tag-green-text)]">
        <span className="h-1.5 w-1.5 rounded-full bg-[var(--tag-green-icon)]" />
        Online
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--tag-orange-bg)] px-2.5 py-1 text-[11px] font-medium text-[var(--tag-orange-text)]">
      <span className="h-1.5 w-1.5 rounded-full bg-[var(--tag-orange-icon)]" />
      Desativado
    </span>
  )
}

export default function AppsView({
  mcpUrl,
  status,
  isChecking,
  statusError,
  enabledStores,
  totalStores,
  connectedApps,
  busyGrantId,
  onOpenConnect,
  onRefresh,
  onManageAuth,
  onRevoke,
}: AppsViewProps) {
  const tools = status?.tools ?? []
  const isOnline = Boolean(status?.enabled) && !statusError

  return (
    <div className="mx-auto flex w-full max-w-[1180px] flex-col gap-8 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <section className="flex flex-col gap-5">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div className="min-w-0 max-w-[560px]">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--fg-muted)]">
              Aplicativos e IA
            </p>
            <h1 className="mt-1.5 text-balance text-[24px] font-semibold leading-[1.2] tracking-[-0.03em] text-[var(--myshop-text-strong)] sm:text-[27px]">
              As suas IAs ligadas às lojas
            </h1>
            <p className="mt-2 text-pretty text-[13px] leading-relaxed text-[var(--fg-subtle)]">
              Veja os aplicativos que já falam com as lojas através do MCP e ligue
              um novo em poucos passos.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onManageAuth}
              className="inline-flex h-10 items-center gap-2 rounded-full border border-[var(--border-base)] bg-[var(--bg-base)] px-4 text-[12.5px] font-semibold text-[var(--fg-base)] transition-colors hover:bg-[var(--bg-subtle)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-interactive)]"
            >
              <ShieldCheck className="h-4 w-4" strokeWidth={2} />
              Autorizações MCP
            </button>
            <button
              type="button"
              onClick={() => onOpenConnect()}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-[var(--button-inverted)] px-5 text-[12.5px] font-semibold text-[var(--button-inverted-fg)] shadow-[var(--buttons-inverted)] transition-opacity hover:opacity-90 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-interactive)] focus-visible:ring-offset-2"
            >
              <Plus className="h-4 w-4" strokeWidth={2.4} />
              Conectar MCP
            </button>
          </div>
        </div>

        <div
          aria-labelledby="mcp-server-title"
          aria-busy={isChecking}
          className="overflow-hidden rounded-[26px] border border-[var(--border-base)] bg-[var(--bg-base)] shadow-[var(--elevation-card-rest)]"
        >
          <div className="flex flex-col gap-6 p-5 sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--button-inverted)] text-[var(--button-inverted-fg)]">
                  <Cable className="h-5 w-5" strokeWidth={1.9} />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2
                      id="mcp-server-title"
                      className="text-[16.5px] font-semibold tracking-[-0.02em] text-[var(--myshop-text-strong)]"
                    >
                      Servidor MCP das lojas
                    </h2>
                    <StatusPill
                      status={status}
                      isChecking={isChecking}
                      statusError={statusError}
                    />
                  </div>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--fg-subtle)]">
                    É este endereço que cada IA usa para consultar produtos, gerir
                    encomendas e preparar temas.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onRefresh}
                disabled={isChecking}
                className="inline-flex h-9 items-center gap-2 rounded-full border border-[var(--border-base)] bg-[var(--bg-base)] px-3.5 text-[12px] font-semibold text-[var(--fg-base)] transition-colors hover:bg-[var(--bg-subtle)] disabled:cursor-wait disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-interactive)]"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isChecking ? "animate-spin" : ""}`}
                  strokeWidth={2.1}
                />
                {isChecking ? "A verificar" : "Verificar servidor"}
              </button>
            </div>

            <div className="flex items-center gap-3 rounded-[18px] bg-[var(--bg-subtle)] p-1.5 pl-4">
              <span className="hidden shrink-0 font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[var(--fg-muted)] sm:inline">
                URL MCP
              </span>
              <code className="min-w-0 flex-1 truncate font-mono text-[12.5px] text-[var(--fg-base)]">
                {mcpUrl}
              </code>
              <CopyButton value={mcpUrl} label="Copiar endereço MCP" />
            </div>

            {isChecking ? (
              <div
                role="status"
                aria-label="A verificar o servidor MCP"
                className="grid grid-cols-2 gap-2 sm:grid-cols-4"
              >
                {[0, 1, 2, 3].map((index) => (
                  <div
                    key={index}
                    className="rounded-[16px] border border-[var(--border-base)] bg-[var(--bg-subtle)] px-3.5 py-3"
                  >
                    <span className="block h-2.5 w-16 animate-pulse rounded bg-[var(--bg-subtle-hover)]" />
                    <span className="mt-2.5 block h-4 w-24 animate-pulse rounded bg-[var(--bg-subtle-hover)]" />
                  </div>
                ))}
                <span className="sr-only">A obter dados do servidor MCP…</span>
              </div>
            ) : isOnline && status ? (
              <>
                <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {[
                    {
                      label: "Protocolo",
                      value: status.protocol_version || "—",
                      mono: true,
                    },
                    {
                      label: "Servidor",
                      value: status.server_version
                        ? `${status.server_name} ${status.server_version}`
                        : status.server_name,
                      mono: false,
                    },
                    {
                      label: "Ferramentas",
                      value: String(tools.length),
                      mono: true,
                    },
                    {
                      label: "Lojas ativas",
                      value: `${enabledStores} de ${totalStores}`,
                      mono: true,
                    },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-[16px] border border-[var(--border-base)] bg-[var(--bg-subtle)] px-3.5 py-3"
                    >
                      <dt className="text-[10.5px] font-medium uppercase tracking-[0.08em] text-[var(--fg-muted)]">
                        {item.label}
                      </dt>
                      <dd
                        className={`mt-1 truncate text-[13px] font-semibold text-[var(--myshop-text-strong)] ${
                          item.mono ? "font-mono text-[12px] tabular-nums" : ""
                        }`}
                        title={item.value}
                      >
                        {item.value}
                      </dd>
                    </div>
                  ))}
                </dl>

                {tools.length > 0 && (
                  <details className="group rounded-[16px] border border-[var(--border-base)] px-4 py-3">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-lg text-[12.5px] font-medium text-[var(--fg-base)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-interactive)] [&::-webkit-details-marker]:hidden">
                      Ferramentas que as IAs podem usar ({tools.length})
                      <span className="flex shrink-0 items-center gap-1 whitespace-nowrap text-[11.5px] font-normal text-[var(--fg-muted)]">
                        Ver lista
                        <ChevronRight className="h-3.5 w-3.5 transition-transform group-open:rotate-90" />
                      </span>
                    </summary>
                    <ul className="mt-3 flex flex-wrap gap-1.5">
                      {tools.map((tool) => (
                        <li
                          key={tool.name}
                          title={tool.description}
                          className="rounded-lg bg-[var(--bg-subtle)] px-2 py-1 font-mono text-[11px] text-[var(--fg-subtle)]"
                        >
                          {tool.name}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </>
            ) : status && !status.enabled && !statusError ? (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-[18px] bg-[var(--tag-orange-bg)] px-4 py-3.5 text-[var(--tag-orange-text)]"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="text-[12.5px] leading-relaxed">
                  <p className="font-semibold">O servidor MCP está desativado.</p>
                  <p className="mt-0.5 opacity-90">
                    Ative o MCP na configuração do backend para que as IAs consigam
                    ligar-se às lojas.
                  </p>
                </div>
              </div>
            ) : (
              <div
                role="alert"
                className="flex flex-wrap items-start justify-between gap-3 rounded-[18px] bg-[var(--tag-orange-bg)] px-4 py-3.5 text-[var(--tag-orange-text)]"
              >
                <div className="flex items-start gap-3">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <div className="text-[12.5px] leading-relaxed">
                    <p className="font-semibold">
                      Não foi possível ler o estado do servidor MCP.
                    </p>
                    <p className="mt-0.5 opacity-90">
                      O link abaixo usa o endereço configurado como referência. Tente
                      verificar novamente dentro de momentos.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onRefresh}
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-[var(--bg-base)] px-3 text-[12px] font-semibold text-[var(--fg-base)] transition-colors hover:bg-[var(--bg-subtle)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-interactive)]"
                >
                  <RefreshCw className="h-3 w-3" />
                  Tentar novamente
                </button>
              </div>
            )}

            {!isChecking && enabledStores === 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] border border-[var(--border-base)] bg-[var(--bg-subtle)] px-4 py-3 text-[12.5px] text-[var(--fg-subtle)]">
                <p>
                  Por segurança, nenhuma loja está exposta às IAs até ligar o
                  interruptor em Autorizações MCP.
                </p>
                <button
                  type="button"
                  onClick={onManageAuth}
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-[var(--border-base)] bg-[var(--bg-base)] px-3 text-[12px] font-semibold text-[var(--fg-base)] transition-colors hover:bg-[var(--bg-subtle)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-interactive)]"
                >
                  Ativar loja
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>

        <section aria-labelledby="connected-apps-title" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0">
              <h2
                id="connected-apps-title"
                className="text-[16.5px] font-semibold tracking-[-0.02em] text-[var(--myshop-text-strong)]"
              >
                Aplicativos ligados
              </h2>
              <p className="mt-1 text-[12.5px] text-[var(--fg-subtle)]">
                {connectedApps.length > 0
                  ? `${connectedApps.length} ${
                      connectedApps.length === 1
                        ? "aplicativo ligado"
                        : "aplicativos ligados"
                    } por OAuth ou chave técnica.`
                  : "Ainda não há nenhuma IA ligada às lojas."}
              </p>
            </div>
            {connectedApps.length > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-base)] bg-[var(--bg-base)] px-3 py-1 text-[11.5px] font-semibold text-[var(--fg-base)] tabular-nums">
                <Plug className="h-3.5 w-3.5 text-[var(--tag-green-text)]" strokeWidth={2.2} />
                {connectedApps.length} {connectedApps.length === 1 ? "ligado" : "ligados"}
              </span>
            )}
          </div>

          {connectedApps.length === 0 ? (
            <div className="flex flex-col items-center gap-4 rounded-[26px] border border-dashed border-[var(--border-strong)] bg-[var(--bg-base)] px-6 py-11 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--bg-subtle)] text-[var(--fg-base)]">
                <Plug className="h-5 w-5" strokeWidth={1.9} />
              </span>
              <div className="max-w-[420px]">
                <h3 className="text-[15px] font-semibold tracking-[-0.015em] text-[var(--myshop-text-strong)]">
                  Nenhuma IA ligada ainda
                </h3>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-[var(--fg-subtle)]">
                  Use <span className="font-medium text-[var(--fg-base)]">Conectar MCP</span>{" "}
                  para ligar o primeiro aplicativo. Assim que a IA conclui o login
                  OAuth, a ligação aparece aqui automaticamente.
                </p>
              </div>
            </div>
          ) : (
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {connectedApps.map((app) => {
                const definition = getMcpApp(app.appId)
                const busy = busyGrantId === app.grantId
                return (
                  <li
                    key={app.grantId}
                    className="flex flex-col rounded-[22px] border border-[var(--border-base)] bg-[var(--bg-base)] p-4 shadow-[var(--elevation-card-rest)] transition-shadow hover:shadow-[var(--elevation-card-hover)]"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] border border-[var(--border-base)] bg-[var(--bg-subtle)] text-[var(--myshop-text-strong)]">
                          <McpAppLogo appId={app.appId} size={21} />
                        </span>
                        <div className="min-w-0">
                          <h3 className="truncate text-[14px] font-semibold tracking-[-0.01em] text-[var(--myshop-text-strong)]">
                            {definition.name}
                          </h3>
                          <p className="mt-0.5 truncate text-[11.5px] text-[var(--fg-muted)]">
                            Ligado em {formatConnectedAt(app.connectedAt)}
                            {app.grantType === "pat" ? " · Chave técnica" : " · OAuth"}
                          </p>
                        </div>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--tag-green-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--tag-green-text)]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[var(--tag-green-icon)]" />
                        Ligado
                      </span>
                    </div>

                    <p className="mt-3 flex-1 text-pretty text-[12.5px] leading-relaxed text-[var(--fg-subtle)]">
                      {definition.blurb}
                      {app.clientName && app.clientName !== definition.name ? (
                        <span className="mt-1 block truncate text-[11px] text-[var(--fg-muted)]">
                          Cliente: {app.clientName}
                        </span>
                      ) : null}
                    </p>

                    <div className="mt-4 flex items-center gap-2 border-t border-[var(--border-base)] pt-3">
                      <button
                        type="button"
                        onClick={() => onOpenConnect(app.appId)}
                        className="inline-flex h-8 items-center rounded-full border border-[var(--border-base)] bg-[var(--bg-base)] px-3 text-[11.5px] font-semibold text-[var(--fg-base)] transition-colors hover:bg-[var(--bg-subtle)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-interactive)]"
                      >
                        Ver ligação
                      </button>
                      <button
                        type="button"
                        onClick={() => onRevoke(app.grantId)}
                        disabled={busy}
                        className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[11.5px] font-semibold text-[var(--fg-subtle)] transition-colors hover:bg-[var(--tag-red-bg)] hover:text-[var(--tag-red-text)] disabled:cursor-wait disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag-red-text)]"
                      >
                        <Unplug className="h-3.5 w-3.5" strokeWidth={2} />
                        {busy ? "A desligar…" : "Desligar"}
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </section>
    </div>
  )
}
