import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  getMcpApp,
  MCP_APPS,
  type ConnectedMcpApp,
  type McpAppId,
  type McpServerStatus,
} from "../../lib/mcp-apps"
import {
  AlertTriangle,
  Check,
  ChevronRight,
  Loader,
  Plug,
  RefreshCw,
  ShieldCheck,
  X,
} from "../icons"
import CopyButton from "./copy-button"
import McpAppLogo from "./mcp-app-logo"

type ConnectMcpSheetProps = {
  mcpUrl: string
  status: McpServerStatus | null
  isChecking: boolean
  statusError: boolean
  connectedApps: ConnectedMcpApp[]
  enabledStores: number
  totalStores: number
  initialAppId?: McpAppId | null
  onClose: () => void
  onRefreshStatus: () => void
  onManageAuth: () => void
}

function firstOpenApp(connectedApps: ConnectedMcpApp[]): McpAppId {
  const linked = new Set(connectedApps.map((app) => app.appId))
  return MCP_APPS.find((app) => !linked.has(app.id))?.id ?? MCP_APPS[0].id
}

export default function ConnectMcpSheet({
  mcpUrl,
  status,
  isChecking,
  statusError,
  connectedApps,
  enabledStores,
  totalStores,
  initialAppId = null,
  onClose,
  onRefreshStatus,
  onManageAuth,
}: ConnectMcpSheetProps) {
  const [selectedId, setSelectedId] = useState<McpAppId>(
    initialAppId ?? firstOpenApp(connectedApps)
  )
  const [retrying, setRetrying] = useState(false)
  const dialogRef = useRef<HTMLDivElement>(null)

  const app = getMcpApp(selectedId)
  const linkedIds = useMemo(
    () => new Set(connectedApps.map((item) => item.appId)),
    [connectedApps]
  )
  const alreadyLinked = linkedIds.has(selectedId)
  const checking = isChecking || retrying
  const isOnline = Boolean(status?.enabled) && !statusError

  useEffect(() => {
    dialogRef.current?.focus()
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [onClose])

  const retryStatus = useCallback(() => {
    setRetrying(true)
    onRefreshStatus()
    window.setTimeout(() => setRetrying(false), 600)
  }, [onRefreshStatus])

  const headerMeta = status?.enabled
    ? `${status.server_name} · ${status.tools.length} ferramentas`
    : "Servidor MCP desativado"

  return (
    <div
      className="fixed inset-0 z-[330] flex items-center justify-center bg-black/[0.45] p-3 backdrop-blur-[3px] sm:p-6"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="connect-mcp-title"
        className="flex max-h-[90vh] w-full max-w-[880px] flex-col overflow-hidden rounded-[26px] border border-[var(--border-base)] bg-[var(--bg-base)] shadow-[var(--elevation-modal)] outline-none"
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[var(--border-base)] px-5 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-[var(--button-inverted)] text-[var(--button-inverted-fg)]">
              <Plug className="h-[18px] w-[18px]" strokeWidth={1.9} />
            </span>
            <div className="min-w-0">
              <h2
                id="connect-mcp-title"
                className="text-[16px] font-semibold tracking-[-0.025em] text-[var(--myshop-text-strong)]"
              >
                Conectar MCP
              </h2>
              <p className="mt-0.5 truncate text-[12px] text-[var(--fg-subtle)]">
                Escolha o aplicativo que vai usar as suas lojas.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--fg-subtle)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--fg-base)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-interactive)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="grid grid-cols-1 gap-5 p-4 sm:p-5 md:grid-cols-[268px_1fr] md:gap-6 md:p-6">
            <div className="flex flex-col gap-2">
              <p className="px-1 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[var(--fg-muted)]">
                1. Escolha o aplicativo
              </p>
              <div className="space-y-1.5" role="group" aria-label="Aplicativos">
                {MCP_APPS.map((option) => {
                  const selected = option.id === selectedId
                  const linked = linkedIds.has(option.id)
                  return (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setSelectedId(option.id)}
                      className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-interactive)] ${
                        selected
                          ? "bg-[var(--bg-subtle)] ring-1 ring-[var(--border-strong)]"
                          : "hover:bg-[var(--bg-subtle)]"
                      }`}
                    >
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] border text-[var(--myshop-text-strong)] transition-colors ${
                          selected
                            ? "border-[var(--border-strong)] bg-[var(--bg-base)]"
                            : "border-[var(--border-base)] bg-[var(--bg-subtle)]"
                        }`}
                      >
                        <McpAppLogo appId={option.id} size={19} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5 text-[13px] font-semibold text-[var(--myshop-text-strong)]">
                          <span className="truncate">{option.name}</span>
                          {linked && (
                            <span
                              className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--tag-green-icon)]"
                              title="Já ligado"
                            />
                          )}
                        </span>
                        <span className="mt-0.5 block truncate text-[11.5px] text-[var(--fg-subtle)]">
                          {option.blurb}
                        </span>
                      </span>
                      {selected && (
                        <Check
                          className="h-3.5 w-3.5 shrink-0 text-[var(--fg-base)]"
                          strokeWidth={2.6}
                        />
                      )}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="flex min-w-0 flex-col gap-4">
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[var(--fg-muted)]">
                2. Ligue o aplicativo
              </p>

              {checking ? (
                <div
                  role="status"
                  aria-live="polite"
                  aria-label="A verificar o servidor MCP"
                  className="flex flex-1 flex-col gap-4"
                >
                  <div className="rounded-[18px] border border-[var(--border-base)] bg-[var(--bg-subtle)] p-4">
                    <div className="flex items-center gap-2 text-[12.5px] font-medium text-[var(--fg-base)]">
                      <Loader className="h-4 w-4 animate-spin" />
                      A verificar o servidor MCP…
                    </div>
                    <div className="mt-4 space-y-2.5" aria-hidden="true">
                      <span className="block h-3 w-3/4 animate-pulse rounded-md bg-[var(--bg-subtle-hover)]" />
                      <span className="block h-3 w-full animate-pulse rounded-md bg-[var(--bg-subtle-hover)]" />
                      <span className="block h-10 w-full animate-pulse rounded-xl bg-[var(--bg-subtle-hover)]" />
                      <span className="block h-3 w-2/3 animate-pulse rounded-md bg-[var(--bg-subtle-hover)]" />
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--fg-muted)]">
                      Endereço MCP
                    </p>
                    <div className="mt-2 flex items-center gap-2 rounded-[16px] bg-[var(--bg-subtle)] p-1.5 pl-3.5">
                      <code className="min-w-0 flex-1 truncate font-mono text-[12px] text-[var(--fg-base)]">
                        {mcpUrl}
                      </code>
                      <CopyButton value={mcpUrl} label="Copiar endereço MCP" />
                    </div>
                  </div>

                  <div className="rounded-[18px] border border-[var(--border-base)] p-4">
                    <div className="flex items-start gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] border border-[var(--border-base)] bg-[var(--bg-subtle)] text-[var(--myshop-text-strong)]">
                        <McpAppLogo appId={app.id} size={19} />
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-[13px] font-semibold text-[var(--myshop-text-strong)]">
                          Ligar no {app.name}
                        </h3>
                        <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--fg-subtle)]">
                          Em {app.name}, abra{" "}
                          <span className="font-medium text-[var(--fg-base)]">
                            {app.where}
                          </span>{" "}
                          e cole o endereço acima.
                        </p>
                      </div>
                    </div>

                    <details className="group mt-3 rounded-xl bg-[var(--bg-subtle)] px-3 py-2.5">
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-lg text-[12px] font-medium text-[var(--fg-base)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-interactive)] [&::-webkit-details-marker]:hidden">
                        Ver passos detalhados
                        <ChevronRight className="h-3.5 w-3.5 text-[var(--fg-muted)] transition-transform group-open:rotate-90" />
                      </summary>
                      <ol className="mt-2.5 space-y-2">
                        {app.steps.map((step, index) => (
                          <li
                            key={step}
                            className="flex gap-2.5 text-[12px] leading-relaxed text-[var(--fg-subtle)]"
                          >
                            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--bg-base)] text-[10.5px] font-semibold text-[var(--fg-base)] tabular-nums ring-1 ring-[var(--border-base)]">
                              {index + 1}
                            </span>
                            <span>{step}</span>
                          </li>
                        ))}
                      </ol>
                    </details>
                  </div>

                  {alreadyLinked && (
                    <p className="flex items-start gap-2 rounded-[14px] bg-[var(--tag-green-bg)] px-3 py-2.5 text-[12px] leading-relaxed text-[var(--tag-green-text)]">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={2.4} />
                      {app.name} já está ligado às lojas.
                    </p>
                  )}

                  {enabledStores === 0 && (
                    <p className="flex items-start gap-2 rounded-[14px] bg-[var(--tag-orange-bg)] px-3 py-2.5 text-[12px] leading-relaxed text-[var(--tag-orange-text)]">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      Nenhuma loja está ativa no MCP. Ative pelo menos uma em
                      Autorizações MCP antes de ligar o {app.name}.
                    </p>
                  )}

                  {statusError && (
                    <p className="flex items-start gap-2 rounded-[14px] bg-[var(--tag-red-bg)] px-3 py-2.5 text-[12px] leading-relaxed text-[var(--tag-red-text)]">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      Não foi possível confirmar o estado do servidor MCP. Pode
                      continuar, mas confirme que o backend está acessível.
                    </p>
                  )}
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[var(--border-base)] bg-[var(--bg-subtle)] px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2 text-[11.5px] text-[var(--fg-subtle)]">
            {checking ? (
              <>
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--fg-muted)]" />
                A verificar o servidor MCP…
              </>
            ) : isOnline ? (
              <>
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--tag-green-icon)]" />
                <span className="truncate">Online · {headerMeta}</span>
              </>
            ) : (
              <>
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[var(--tag-orange-icon)]" />
                <span className="truncate">{headerMeta}</span>
                <button
                  type="button"
                  onClick={retryStatus}
                  disabled={checking}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[11.5px] font-semibold text-[var(--tag-orange-text)] transition-colors hover:bg-[var(--tag-orange-bg)] disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag-orange-text)]"
                >
                  <RefreshCw className="h-3 w-3" />
                  Tentar novamente
                </button>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded-full px-4 text-[12.5px] font-semibold text-[var(--fg-subtle)] transition-colors hover:bg-[var(--bg-subtle-hover)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-interactive)]"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={onManageAuth}
              disabled={checking || !isOnline}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-[var(--button-inverted)] px-5 text-[12.5px] font-semibold text-[var(--button-inverted-fg)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-interactive)] focus-visible:ring-offset-2"
            >
              <ShieldCheck className="h-4 w-4" strokeWidth={2} />
              {enabledStores === 0
                ? "Ativar lojas no MCP"
                : totalStores > 0
                  ? "Gerir autorizações"
                  : "Abrir autorizações"}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
