import {
  getMcpApp,
  type ConnectedMcpApp,
  type McpServerStatus,
  type McpStoreRow,
} from "../../lib/mcp-apps"
import {
  AlertTriangle,
  ChevronRight,
  Plug,
  Plus,
  RefreshCw,
  Unplug,
} from "../icons"
import CopyButton from "./copy-button"
import McpAppLogo from "./mcp-app-logo"
import StoreAuthList from "./store-auth-list"

type AppsViewProps = {
  mcpUrl: string
  status: McpServerStatus | null
  isChecking: boolean
  statusError: boolean
  stores: McpStoreRow[]
  storesError: boolean
  connectedApps: ConnectedMcpApp[]
  updatingStoreId: string | null
  busyGrantId: string | null
  onOpenConnect: () => void
  onRefresh: () => void
  onToggleStore: (storeId: string, enabled: boolean) => void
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

const STATUS_TONES = {
  checking: { label: "A verificar…", dot: "animate-pulse bg-[var(--fg-muted)]" },
  online: { label: "Online", dot: "bg-[var(--tag-green-icon)]" },
  offline: { label: "Desativado", dot: "bg-[var(--tag-orange-icon)]" },
  error: { label: "Sem resposta", dot: "bg-[var(--tag-red-icon)]" },
} as const

export default function AppsView({
  mcpUrl,
  status,
  isChecking,
  statusError,
  stores,
  storesError,
  connectedApps,
  updatingStoreId,
  busyGrantId,
  onOpenConnect,
  onRefresh,
  onToggleStore,
  onRevoke,
}: AppsViewProps) {
  const tools = status?.tools ?? []
  const isOnline = Boolean(status?.enabled) && !statusError
  const toneKey = isChecking
    ? "checking"
    : statusError
      ? "error"
      : isOnline
        ? "online"
        : "offline"
  const tone = STATUS_TONES[toneKey]
  const activeStores = stores.filter((store) => store.authorization.enabled).length
  const totalStores = stores.length

  return (
    <div className="mx-auto flex w-full max-w-[1080px] flex-col gap-6 px-5 py-6 sm:px-8 sm:py-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[22px] font-semibold leading-tight tracking-[-0.02em] text-[var(--myshop-text-strong)]">
            Aplicativos
          </h1>
          <p className="mt-1 max-w-[460px] text-pretty text-[13px] leading-relaxed text-[var(--fg-subtle)]">
            As IAs que podem consultar produtos, preparar carrinhos e acompanhar
            encomendas das suas lojas.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenConnect}
          className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-full bg-[var(--button-inverted)] px-5 text-[13px] font-semibold text-[var(--button-inverted-fg)] shadow-[var(--buttons-inverted)] transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-interactive)] focus-visible:ring-offset-2"
        >
          <Plus className="h-4 w-4" strokeWidth={2.4} />
          Ligar aplicativo
        </button>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <section
          aria-labelledby="connected-apps-title"
          className="flex min-w-0 flex-col gap-3"
        >
          <div className="flex items-baseline justify-between gap-3">
            <h2
              id="connected-apps-title"
              className="text-[14px] font-semibold tracking-[-0.01em] text-[var(--myshop-text-strong)]"
            >
              Aplicativos ligados
            </h2>
            {connectedApps.length > 0 && (
              <span className="text-[12px] tabular-nums text-[var(--fg-muted)]">
                {connectedApps.length}{" "}
                {connectedApps.length === 1 ? "ligado" : "ligados"}
              </span>
            )}
          </div>

          {connectedApps.length === 0 ? (
            <div className="flex flex-col items-start gap-3 rounded-[20px] border border-dashed border-[var(--border-strong)] bg-[var(--bg-base)] px-5 py-6">
              <span
                aria-hidden="true"
                className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[var(--bg-subtle)] text-[var(--fg-subtle)]"
              >
                <Plug className="h-4 w-4" strokeWidth={1.9} />
              </span>
              <div className="max-w-[420px]">
                <p className="text-[13px] font-medium text-[var(--myshop-text-strong)]">
                  Ainda não há nenhuma IA ligada
                </p>
                <p className="mt-1 text-[12px] leading-relaxed text-[var(--fg-subtle)]">
                  Use «Ligar aplicativo» para adicionar a primeira. Assim que
                  concluir o login no aplicativo, ela aparece aqui.
                </p>
              </div>
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border-base)] overflow-hidden rounded-[20px] border border-[var(--border-base)] bg-[var(--bg-base)]">
              {connectedApps.map((app) => {
                const definition = getMcpApp(app.appId)
                const busy = busyGrantId === app.grantId
                const meta = [
                  `Ligado em ${formatConnectedAt(app.connectedAt)}`,
                  app.grantType === "pat" ? "Chave técnica" : "OAuth",
                  app.clientName && app.clientName !== definition.name
                    ? app.clientName
                    : null,
                ].filter(Boolean)

                return (
                  <li
                    key={app.grantId}
                    className="flex items-center gap-3 px-4 py-3"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[var(--border-base)] bg-[var(--bg-subtle)] text-[var(--myshop-text-strong)]">
                      <McpAppLogo appId={app.appId} size={18} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-semibold text-[var(--myshop-text-strong)]">
                        {definition.name}
                      </p>
                      <p className="truncate text-[12px] text-[var(--fg-muted)]">
                        {meta.join(" · ")}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRevoke(app.grantId)}
                      disabled={busy}
                      aria-label={`Desligar ${definition.name}`}
                      className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[12px] font-medium text-[var(--fg-subtle)] transition-colors hover:bg-[var(--tag-red-bg)] hover:text-[var(--tag-red-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag-red-text)] disabled:cursor-wait disabled:opacity-60"
                    >
                      <Unplug className="h-3.5 w-3.5" strokeWidth={2} />
                      {busy ? "A desligar…" : "Desligar"}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <div className="flex min-w-0 flex-col gap-4">
          <section
            aria-labelledby="mcp-server-title"
            aria-busy={isChecking}
            className="rounded-[20px] border border-[var(--border-base)] bg-[var(--bg-base)] p-4 sm:p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2
                  id="mcp-server-title"
                  className="text-[14px] font-semibold tracking-[-0.01em] text-[var(--myshop-text-strong)]"
                >
                  Servidor MCP
                </h2>
                <p className="mt-1 flex items-center gap-1.5 text-[12px] text-[var(--fg-subtle)]">
                  <span
                    aria-hidden="true"
                    className={`h-1.5 w-1.5 shrink-0 rounded-full ${tone.dot}`}
                  />
                  {tone.label}
                  {isOnline && status?.server_version ? (
                    <span className="text-[var(--fg-muted)]">
                      · v{status.server_version}
                    </span>
                  ) : null}
                </p>
              </div>
              <button
                type="button"
                onClick={onRefresh}
                disabled={isChecking}
                aria-label="Verificar servidor"
                title="Verificar servidor"
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--fg-subtle)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--fg-base)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-interactive)] disabled:cursor-wait disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-4 w-4 ${isChecking ? "animate-spin" : ""}`}
                  strokeWidth={2}
                />
              </button>
            </div>

            <p className="mt-4 text-[12px] text-[var(--fg-muted)]">
              Endereço MCP
            </p>
            <div className="mt-1.5 flex items-center gap-2 rounded-[12px] bg-[var(--bg-subtle)] py-1 pl-3 pr-1">
              <code className="min-w-0 flex-1 truncate font-mono text-[12px] text-[var(--fg-base)]">
                {mcpUrl}
              </code>
              <CopyButton value={mcpUrl} label="Copiar endereço MCP" />
            </div>

            {isOnline && status ? (
              <>
                <p className="mt-3 text-[12px] text-[var(--fg-muted)]">
                  {tools.length} {tools.length === 1 ? "ferramenta" : "ferramentas"}
                  {" · "}
                  {activeStores} de {totalStores}{" "}
                  {totalStores === 1 ? "loja ligada" : "lojas ligadas"}
                </p>

                {tools.length > 0 && (
                  <details className="group mt-3 border-t border-[var(--border-base)] pt-3">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-lg text-[12px] font-medium text-[var(--fg-subtle)] outline-none transition-colors hover:text-[var(--fg-base)] focus-visible:ring-2 focus-visible:ring-[var(--border-interactive)] [&::-webkit-details-marker]:hidden">
                      Ver ferramentas
                      <ChevronRight
                        className="h-3.5 w-3.5 shrink-0 transition-transform group-open:rotate-90"
                        strokeWidth={2}
                      />
                    </summary>
                    <ul className="mt-2.5 flex flex-wrap gap-1.5">
                      {tools.map((tool) => (
                        <li
                          key={tool.name}
                          title={tool.description}
                          className="rounded-md bg-[var(--bg-subtle)] px-2 py-1 font-mono text-[12px] text-[var(--fg-subtle)]"
                        >
                          {tool.name}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </>
            ) : statusError ? (
              <div
                role="alert"
                className="mt-3 flex items-start gap-2.5 rounded-[12px] bg-[var(--tag-orange-bg)] px-3 py-2.5 text-[12px] leading-relaxed text-[var(--tag-orange-text)]"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-medium">O servidor não respondeu.</p>
                  <button
                    type="button"
                    onClick={onRefresh}
                    className="mt-0.5 cursor-pointer font-medium underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag-orange-text)]"
                  >
                    Verificar novamente
                  </button>
                </div>
              </div>
            ) : !isChecking && status && !status.enabled ? (
              <p className="mt-3 rounded-[12px] bg-[var(--tag-orange-bg)] px-3 py-2.5 text-[12px] leading-relaxed text-[var(--tag-orange-text)]">
                O servidor MCP está desativado no backend.
              </p>
            ) : null}
          </section>

          <section
            aria-labelledby="mcp-stores-title"
            className="rounded-[20px] border border-[var(--border-base)] bg-[var(--bg-base)] p-4 sm:p-5"
          >
            <div className="flex items-baseline justify-between gap-3">
              <h2
                id="mcp-stores-title"
                className="text-[14px] font-semibold tracking-[-0.01em] text-[var(--myshop-text-strong)]"
              >
                Lojas no MCP
              </h2>
              {totalStores > 0 && (
                <span className="text-[12px] tabular-nums text-[var(--fg-muted)]">
                  {activeStores} de {totalStores}{" "}
                  {totalStores === 1 ? "ligada" : "ligadas"}
                </span>
              )}
            </div>
            <p className="mt-1 text-[12px] leading-relaxed text-[var(--fg-subtle)]">
              As IAs só entram nas lojas que ligar aqui.
            </p>
            <div className="mt-3 border-t border-[var(--border-base)] pt-2">
              {storesError ? (
                <p className="flex items-start gap-2 py-1 text-[12px] leading-relaxed text-[var(--tag-orange-text)]">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  Não foi possível carregar as lojas.
                </p>
              ) : (
                <StoreAuthList
                  stores={stores}
                  updatingStoreId={updatingStoreId}
                  onToggle={onToggleStore}
                />
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
