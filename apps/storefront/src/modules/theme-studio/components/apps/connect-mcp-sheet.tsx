"use client"

import {
  getMcpApp,
  MCP_APPS,
  MCP_TENANT_HEADER,
  type ConnectedMcpApp,
  type McpAppId,
  type McpServerStatus,
} from "@modules/theme-studio/lib/mcp-apps"
import {
  Check,
  ChevronRight,
  CircleCheck,
  LoaderCircle,
  Plug,
  RefreshCw,
  TriangleAlert,
  X,
} from "lucide-react"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useModalDialog } from "@modules/theme-studio/lib/use-modal-dialog"
import CopyButton from "./copy-button"
import McpAppLogo from "./mcp-app-logo"

export type ConnectMcpResult = { ok: boolean; error?: string }

type ConnectMcpSheetProps = {
  mcpUrl: string
  tenantSlug?: string
  status: McpServerStatus
  isChecking: boolean
  connectedApps: ConnectedMcpApp[]
  initialAppId?: McpAppId | null
  onClose: () => void
  onRefreshStatus: () => Promise<McpServerStatus>
  onConnect: (appId: McpAppId) => Promise<ConnectMcpResult>
  onViewApps: () => void
}

type Phase = "choose" | "connecting" | "done"

function firstOpenApp(connectedApps: ConnectedMcpApp[]): McpAppId {
  const linked = new Set(connectedApps.map((app) => app.appId))
  return MCP_APPS.find((app) => !linked.has(app.id))?.id ?? MCP_APPS[0].id
}

export default function ConnectMcpSheet({
  mcpUrl,
  tenantSlug,
  status,
  isChecking,
  connectedApps,
  initialAppId = null,
  onClose,
  onRefreshStatus,
  onConnect,
  onViewApps,
}: ConnectMcpSheetProps) {
  const [selectedId, setSelectedId] = useState<McpAppId>(
    initialAppId ?? firstOpenApp(connectedApps)
  )
  const [phase, setPhase] = useState<Phase>("choose")
  const [error, setError] = useState<string | null>(null)
  const [retrying, setRetrying] = useState(false)
  const dialogRef = useModalDialog<HTMLDivElement>(onClose, {
    dismissible: phase !== "connecting",
  })
  const viewAppsRef = useRef<HTMLButtonElement>(null)

  const app = getMcpApp(selectedId)
  const linkedIds = useMemo(
    () => new Set(connectedApps.map((item) => item.appId)),
    [connectedApps]
  )
  const alreadyLinked = linkedIds.has(selectedId)
  const checking = isChecking || retrying

  useEffect(() => {
    if (phase === "done") viewAppsRef.current?.focus({ preventScroll: true })
  }, [phase])

  const retryStatus = useCallback(async () => {
    setRetrying(true)
    try {
      await onRefreshStatus()
    } finally {
      setRetrying(false)
    }
  }, [onRefreshStatus])

  const handleConfirm = async () => {
    if (!status.online || alreadyLinked) return
    setError(null)
    setPhase("connecting")
    try {
      const result = await onConnect(selectedId)
      if (result.ok) {
        setPhase("done")
      } else {
        setError(
          result.error || "Não foi possível ligar o aplicativo. Tente novamente."
        )
        setPhase("choose")
      }
    } catch {
      setError("Não foi possível ligar o aplicativo. Tente novamente.")
      setPhase("choose")
    }
  }

  const headerMeta = status.online
    ? `${status.serverName ?? "Servidor MCP"} · ${status.tools.length} ferramentas`
    : "Servidor MCP sem resposta"

  return (
    <div
      className="fixed inset-0 z-[330] flex items-center justify-center bg-black/[0.45] p-3 backdrop-blur-[3px] sm:p-6"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && phase !== "connecting") {
          onClose()
        }
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="connect-mcp-title"
        aria-describedby="connect-mcp-desc"
        className="flex max-h-[90vh] w-full max-w-[880px] flex-col overflow-hidden rounded-[26px] border border-white/60 bg-white shadow-[0_36px_100px_-28px_rgba(15,23,42,0.55)] outline-none"
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#ECECEF] px-5 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-[#111214] text-[#F4F4F5]">
              <Plug className="h-[18px] w-[18px]" strokeWidth={1.9} />
            </span>
            <div className="min-w-0">
              <h2
                id="connect-mcp-title"
                className="text-[16px] font-semibold tracking-[-0.025em] text-[#18181B]"
              >
                Conectar MCP
              </h2>
              <p
                id="connect-mcp-desc"
                className="mt-0.5 truncate text-[12px] text-[#71717A]"
              >
                Escolha o aplicativo que vai usar a sua loja.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={phase === "connecting"}
            aria-label="Fechar"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#71717A] transition-colors hover:bg-[#F4F4F5] hover:text-[#18181B] disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18181B]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {phase === "done" ? (
          <div
            role="status"
            className="flex flex-col items-center gap-4 px-6 py-12 text-center sm:py-14"
          >
            <span className="flex h-14 w-14 items-center justify-center rounded-[20px] bg-[#E8F3EC] text-[#1E6B45]">
              <CircleCheck className="h-7 w-7" strokeWidth={1.9} />
            </span>
            <div className="max-w-[460px]">
              <h3 className="text-balance text-[19px] font-semibold tracking-[-0.025em] text-[#18181B]">
                {app.name} ligado à sua loja
              </h3>
              <p className="mt-1.5 text-pretty text-[12.5px] leading-relaxed text-[#71717A]">
                Este aplicativo passa a usar o endereço MCP para consultar
                produtos, criar carrinhos e acompanhar encomendas.
              </p>
            </div>
            <div className="mt-2 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                ref={viewAppsRef}
                onClick={onViewApps}
                className="inline-flex h-10 items-center rounded-full bg-[#18181B] px-5 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#2A2A2E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18181B] focus-visible:ring-offset-2"
              >
                Ver aplicativos
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = firstOpenApp([
                    ...connectedApps,
                    { appId: selectedId, connectedAt: new Date().toISOString() },
                  ])
                  setSelectedId(next)
                  setError(null)
                  setPhase("choose")
                }}
                className="inline-flex h-10 items-center rounded-full border border-[#E1E1E5] bg-white px-5 text-[12.5px] font-semibold text-[#27272A] transition-colors hover:bg-[#F7F7F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18181B]"
              >
                Ligar outro aplicativo
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="min-h-0 flex-1 overflow-y-auto">
              <div className="grid grid-cols-1 gap-5 p-4 sm:p-5 md:grid-cols-[268px_1fr] md:gap-6 md:p-6">
                <div className="flex flex-col gap-2">
                  <p className="px-1 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#8A8A94]">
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
                          disabled={phase === "connecting"}
                          onClick={() => {
                            setSelectedId(option.id)
                            setError(null)
                          }}
                          className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18181B] ${
                            selected
                              ? "bg-[#F4F4F5] ring-1 ring-[#18181B]"
                              : "hover:bg-[#FAFAFB]"
                          }`}
                        >
                          <span
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] border text-[#18181B] transition-colors ${
                              selected
                                ? "border-[#D4D4D8] bg-white shadow-[0_1px_2px_rgba(24,24,27,0.08)]"
                                : "border-[#ECECEF] bg-[#FAFAFB]"
                            }`}
                          >
                            <McpAppLogo appId={option.id} size={19} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-1.5 text-[13px] font-semibold text-[#18181B]">
                              <span className="truncate">{option.name}</span>
                              {linked && (
                                <span
                                  className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#1E6B45]"
                                  title="Já ligado"
                                />
                              )}
                            </span>
                            <span className="mt-0.5 block truncate text-[11.5px] text-[#71717A]">
                              {option.blurb}
                            </span>
                          </span>
                          {selected && (
                            <Check
                              className="h-3.5 w-3.5 shrink-0 text-[#18181B]"
                              strokeWidth={2.6}
                            />
                          )}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="flex min-w-0 flex-col gap-4">
                  <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#8A8A94]">
                    2. Ligue o aplicativo
                  </p>

                  {phase === "connecting" ? (
                    <div
                      role="status"
                      aria-live="polite"
                      aria-label="A confirmar ligação com o servidor MCP"
                      className="flex flex-1 flex-col gap-4"
                    >
                      <div className="rounded-[18px] border border-[#EFEFF2] bg-[#FAFAFB] p-4">
                        <div className="flex items-center gap-2 text-[12.5px] font-medium text-[#3F3F46]">
                          <LoaderCircle className="h-4 w-4 animate-spin" />
                          A confirmar ligação com o servidor MCP…
                        </div>
                        <div className="mt-4 space-y-2.5" aria-hidden="true">
                          <span className="block h-3 w-3/4 animate-pulse rounded-md bg-[#E9E9EC]" />
                          <span className="block h-3 w-full animate-pulse rounded-md bg-[#E9E9EC]" />
                          <span className="block h-10 w-full animate-pulse rounded-xl bg-[#EFEFF2]" />
                          <span className="block h-3 w-2/3 animate-pulse rounded-md bg-[#E9E9EC]" />
                          <span className="block h-3 w-1/2 animate-pulse rounded-md bg-[#E9E9EC]" />
                        </div>
                      </div>
                      <div className="rounded-[18px] border border-[#EFEFF2] p-4" aria-hidden="true">
                        <div className="flex gap-3">
                          <span className="h-9 w-9 shrink-0 animate-pulse rounded-[12px] bg-[#EFEFF2]" />
                          <div className="flex-1 space-y-2">
                            <span className="block h-3 w-2/3 animate-pulse rounded-md bg-[#EFEFF2]" />
                            <span className="block h-3 w-5/6 animate-pulse rounded-md bg-[#EFEFF2]" />
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#8A8A94]">
                          Endereço MCP
                        </p>
                        <div className="mt-2 flex items-center gap-2 rounded-[16px] bg-[#F6F6F7] p-1.5 pl-3.5">
                          <code className="min-w-0 flex-1 truncate font-mono text-[12px] text-[#18181B]">
                            {mcpUrl}
                          </code>
                          <CopyButton value={mcpUrl} label="Copiar endereço MCP" />
                        </div>
                        {tenantSlug && (
                          <div className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-[#FAFAFB] py-1 pl-3 pr-1">
                            <span className="min-w-0 truncate font-mono text-[11px] text-[#71717A]">
                              {MCP_TENANT_HEADER}: {tenantSlug}
                            </span>
                            <CopyButton
                              variant="ghost"
                              value={`${MCP_TENANT_HEADER}: ${tenantSlug}`}
                              label="Copiar cabeçalho da loja"
                            />
                          </div>
                        )}
                      </div>

                      <div className="rounded-[18px] border border-[#EFEFF2] p-4">
                        <div className="flex items-start gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] border border-[#ECECEF] bg-[#FAFAFB] text-[#18181B]">
                            <McpAppLogo appId={app.id} size={19} />
                          </span>
                          <div className="min-w-0">
                            <h3 className="text-[13px] font-semibold text-[#18181B]">
                              Ligar no {app.name}
                            </h3>
                            <p className="mt-1 text-[12.5px] leading-relaxed text-[#52525B]">
                              Em {app.name}, abra{" "}
                              <span className="font-medium text-[#27272A]">
                                {app.where}
                              </span>{" "}
                              e cole o endereço acima.
                            </p>
                          </div>
                        </div>

                        <details className="group mt-3 rounded-xl bg-[#FAFAFB] px-3 py-2.5">
                          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-lg text-[12px] font-medium text-[#3F3F46] outline-none focus-visible:ring-2 focus-visible:ring-[#18181B] [&::-webkit-details-marker]:hidden">
                            Ver passos detalhados
                            <ChevronRight
                              className="h-3.5 w-3.5 text-[#8A8A94] transition-transform group-open:rotate-90"
                              strokeWidth={2}
                            />
                          </summary>
                          <ol className="mt-2.5 space-y-2">
                            {app.steps.map((step, index) => (
                              <li
                                key={step}
                                className="flex gap-2.5 text-[12px] leading-relaxed text-[#52525B]"
                              >
                                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white text-[10.5px] font-semibold text-[#3F3F46] tabular-nums ring-1 ring-[#E4E4E8]">
                                  {index + 1}
                                </span>
                                <span>{step}</span>
                              </li>
                            ))}
                          </ol>
                        </details>
                      </div>

                      {error && (
                        <p
                          role="alert"
                          className="flex items-start gap-2 rounded-[14px] bg-[#FEF2F2] px-3 py-2.5 text-[12px] leading-relaxed text-[#B91C1C]"
                        >
                          <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          {error}
                        </p>
                      )}

                      {alreadyLinked && (
                        <p className="flex items-start gap-2 rounded-[14px] bg-[#E8F3EC] px-3 py-2.5 text-[12px] leading-relaxed text-[#1E6B45]">
                          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={2.4} />
                          {app.name} já está ligado a esta loja.
                        </p>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[#ECECEF] bg-[#FAFAFB] px-4 py-3 sm:px-6">
              <div className="flex min-w-0 items-center gap-2 text-[11.5px] text-[#71717A]">
                {checking ? (
                  <>
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#A1A1AA]" />
                    A verificar o servidor MCP…
                  </>
                ) : status.online ? (
                  <>
                    <span className="h-1.5 w-1.5 rounded-full bg-[#1E6B45]" />
                    <span className="truncate">Online · {headerMeta}</span>
                  </>
                ) : (
                  <>
                    <TriangleAlert className="h-3.5 w-3.5 shrink-0 text-[#C2410C]" />
                    <span className="truncate">{headerMeta}</span>
                    <button
                      type="button"
                      onClick={() => void retryStatus()}
                      disabled={checking || phase === "connecting"}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[11.5px] font-semibold text-[#9A3412] transition-colors hover:bg-[#FFF7ED] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9A3412]"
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
                  disabled={phase === "connecting"}
                  className="h-10 rounded-full px-4 text-[12.5px] font-semibold text-[#52525B] transition-colors hover:bg-[#F1F1F3] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18181B]"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => void handleConfirm()}
                  disabled={
                    phase === "connecting" ||
                    !status.online ||
                    checking ||
                    alreadyLinked
                  }
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-[#18181B] px-5 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#2A2A2E] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18181B] focus-visible:ring-offset-2"
                >
                  {phase === "connecting" && (
                    <LoaderCircle className="h-4 w-4 animate-spin" />
                  )}
                  {alreadyLinked
                    ? "Aplicativo já ligado"
                    : phase === "connecting"
                      ? "A ligar…"
                      : "Confirmar ligação"}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
