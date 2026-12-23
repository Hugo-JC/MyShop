import { useEffect, useRef, useState, type KeyboardEvent } from "react"
import {
  getMcpApp,
  MCP_APPS,
  type ConnectedMcpApp,
  type McpAppId,
  type McpServerStatus,
  type McpStoreRow,
} from "../../lib/mcp-apps"
import { AlertTriangle, Check, ChevronRight, X } from "../icons"
import CopyButton from "./copy-button"
import McpAppLogo from "./mcp-app-logo"
import StoreAuthList from "./store-auth-list"

type ConnectMcpSheetProps = {
  mcpUrl: string
  status: McpServerStatus | null
  isChecking: boolean
  statusError: boolean
  connectedApps: ConnectedMcpApp[]
  stores: McpStoreRow[]
  storesError?: boolean
  updatingStoreId: string | null
  initialAppId?: McpAppId | null
  onClose: () => void
  onRefreshStatus: () => void
  onToggleStore: (storeId: string, enabled: boolean) => void
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])'

function firstOpenApp(connectedApps: ConnectedMcpApp[]): McpAppId {
  return (
    MCP_APPS.find(
      (option) => !connectedApps.some((app) => app.appId === option.id)
    )?.id ?? MCP_APPS[0].id
  )
}

export default function ConnectMcpSheet({
  mcpUrl,
  status,
  isChecking,
  statusError,
  connectedApps,
  stores,
  storesError = false,
  updatingStoreId,
  initialAppId = null,
  onClose,
  onRefreshStatus,
  onToggleStore,
}: ConnectMcpSheetProps) {
  const [selectedId, setSelectedId] = useState<McpAppId>(
    initialAppId ?? firstOpenApp(connectedApps)
  )
  const dialogRef = useRef<HTMLDivElement>(null)

  const app = getMcpApp(selectedId)
  const alreadyLinked = connectedApps.some((item) => item.appId === selectedId)
  const isOnline = Boolean(status?.enabled) && !statusError
  const activeStores = stores.filter((store) => store.authorization.enabled).length
  const hasStores = stores.length > 0

  useEffect(() => {
    const previous =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    dialogRef.current?.focus()
    return () => previous?.focus()
  }, [])

  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [onClose])

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [])

  const trapFocus = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Tab") return
    const focusable = Array.from(
      dialogRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR) ?? []
    ).filter((node) => node.getClientRects().length > 0)
    if (focusable.length === 0) return
    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    const active = document.activeElement
    if (event.shiftKey) {
      if (active === first || active === dialogRef.current) {
        event.preventDefault()
        last.focus()
      }
    } else if (active === last) {
      event.preventDefault()
      first.focus()
    }
  }

  return (
    <div
      className="myshop-mcp-overlay fixed inset-0 z-[330] flex items-center justify-center bg-black/[0.45] p-3 backdrop-blur-[3px] sm:p-6"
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
        aria-describedby="connect-mcp-desc"
        onKeyDown={trapFocus}
        className="myshop-mcp-sheet flex max-h-[90vh] w-full max-w-[560px] flex-col overflow-hidden rounded-[22px] border border-[var(--border-base)] bg-[var(--bg-base)] shadow-[var(--elevation-modal)] outline-none"
      >
        <header className="flex shrink-0 items-start justify-between gap-4 px-5 pb-1 pt-5 sm:px-6">
          <div className="min-w-0">
            <h2
              id="connect-mcp-title"
              className="text-[16px] font-semibold leading-snug tracking-[-0.02em] text-[var(--myshop-text-strong)]"
            >
              Ligar aplicativo
            </h2>
            <p
              id="connect-mcp-desc"
              className="mt-0.5 text-[12px] leading-relaxed text-[var(--fg-subtle)]"
            >
              Escolha o aplicativo e as lojas que a IA pode usar.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--fg-subtle)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--fg-base)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-interactive)]"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-6">
          <div
            role="group"
            aria-label="Aplicativo"
            className="grid grid-cols-2 gap-2 sm:grid-cols-3"
          >
            {MCP_APPS.map((option) => {
              const selected = option.id === selectedId
              const linked = connectedApps.some((item) => item.appId === option.id)
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setSelectedId(option.id)}
                  className={`relative flex cursor-pointer items-center gap-2.5 rounded-[14px] border px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-interactive)] ${
                    selected
                      ? "border-[var(--border-interactive)] bg-[var(--bg-subtle)]"
                      : "border-[var(--border-base)] bg-[var(--bg-base)] hover:bg-[var(--bg-subtle)]"
                  }`}
                >
                  <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] border border-[var(--border-base)] bg-[var(--bg-base)] text-[var(--myshop-text-strong)]">
                    <McpAppLogo appId={option.id} size={17} />
                    {linked && (
                      <span
                        aria-hidden="true"
                        title="Já ligado"
                        className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full border border-[var(--bg-base)] bg-[var(--tag-green-bg)] text-[var(--tag-green-text)]"
                      >
                        <Check className="h-2.5 w-2.5" strokeWidth={3} />
                      </span>
                    )}
                  </span>
                  <span className="min-w-0 text-[13px] font-medium leading-snug text-[var(--myshop-text-strong)]">
                    {option.name}
                  </span>
                  {linked && <span className="sr-only">Já ligado</span>}
                </button>
              )
            })}
          </div>

          {alreadyLinked && (
            <p className="mt-3 flex items-start gap-2 text-[12px] leading-relaxed text-[var(--tag-green-text)]">
              <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={2.4} />
              {app.name} já está ligado às lojas.
            </p>
          )}

          <div className="mt-4 flex flex-col gap-3 rounded-[16px] bg-[var(--bg-subtle)] p-4">
            <p className="text-[12px] leading-relaxed text-[var(--fg-subtle)]">
              {app.blurb}
            </p>
            <p className="text-[13px] leading-relaxed text-[var(--fg-base)]">
              Abra{" "}
              <span className="font-medium text-[var(--myshop-text-strong)]">
                {app.where}
              </span>{" "}
              e cole o endereço abaixo.
            </p>
            <div className="flex items-center gap-2 rounded-[12px] border border-[var(--border-base)] bg-[var(--bg-base)] py-1 pl-3 pr-1">
              <code className="min-w-0 flex-1 truncate font-mono text-[12px] text-[var(--fg-base)]">
                {mcpUrl}
              </code>
              <CopyButton value={mcpUrl} label="Copiar endereço MCP" />
            </div>
            <details className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-lg text-[12px] font-medium text-[var(--fg-subtle)] outline-none transition-colors hover:text-[var(--fg-base)] focus-visible:ring-2 focus-visible:ring-[var(--border-interactive)] [&::-webkit-details-marker]:hidden">
                Passos detalhados
                <ChevronRight
                  className="h-3.5 w-3.5 shrink-0 transition-transform group-open:rotate-90"
                  strokeWidth={2}
                />
              </summary>
              <ol className="mt-2.5 flex flex-col gap-2">
                {app.steps.map((step, index) => (
                  <li
                    key={step}
                    className="flex gap-2.5 text-[12px] leading-relaxed text-[var(--fg-subtle)]"
                  >
                    <span className="mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full bg-[var(--bg-base)] text-[12px] font-semibold tabular-nums text-[var(--fg-base)]">
                      {index + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </details>
          </div>

          <section
            aria-labelledby="sheet-stores-title"
            className="mt-4 border-t border-[var(--border-base)] pt-4"
          >
            <div className="flex items-baseline justify-between gap-3">
              <h3
                id="sheet-stores-title"
                className="text-[13px] font-semibold tracking-[-0.01em] text-[var(--myshop-text-strong)]"
              >
                Lojas com acesso
              </h3>
              {hasStores && (
                <span className="text-[12px] tabular-nums text-[var(--fg-muted)]">
                  {activeStores} de {stores.length}{" "}
                  {stores.length === 1 ? "ligada" : "ligadas"}
                </span>
              )}
            </div>
            {hasStores && activeStores === 0 && (
              <p className="mt-1 text-[12px] leading-relaxed text-[var(--tag-orange-text)]">
                Ligue pelo menos uma loja — sem isso as IAs não conseguem entrar em
                lado nenhum.
              </p>
            )}
            <div className="mt-1">
              {!hasStores ? (
                <p className="py-1.5 text-[12px] leading-relaxed text-[var(--fg-subtle)]">
                  <span className="font-medium text-[var(--myshop-text-strong)]">
                    Ainda não há lojas.
                  </span>{" "}
                  Crie uma loja antes de ligar aplicativos.
                </p>
              ) : storesError ? (
                <p className="flex items-start gap-2 py-1.5 text-[12px] leading-relaxed text-[var(--tag-orange-text)]">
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

        <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[var(--border-base)] bg-[var(--bg-subtle)] px-5 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-1.5 text-[12px] text-[var(--fg-subtle)]">
            {isChecking ? (
              <>
                <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-[var(--fg-muted)]" />
                A verificar o servidor…
              </>
            ) : isOnline && status ? (
              <>
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--tag-green-icon)]" />
                <span className="truncate">
                  Servidor online · {status.tools.length}{" "}
                  {status.tools.length === 1 ? "ferramenta" : "ferramentas"}
                </span>
              </>
            ) : (
              <>
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--tag-orange-icon)]" />
                <span className="truncate">
                  {status && !statusError
                    ? "Servidor desativado"
                    : "Servidor sem resposta"}
                </span>
                <button
                  type="button"
                  onClick={onRefreshStatus}
                  className="ml-1 shrink-0 cursor-pointer font-medium text-[var(--fg-base)] underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-interactive)]"
                >
                  Tentar
                </button>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 shrink-0 cursor-pointer items-center rounded-full bg-[var(--button-inverted)] px-5 text-[13px] font-semibold text-[var(--button-inverted-fg)] transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-interactive)] focus-visible:ring-offset-2"
          >
            Concluir
          </button>
        </footer>
      </div>
    </div>
  )
}
