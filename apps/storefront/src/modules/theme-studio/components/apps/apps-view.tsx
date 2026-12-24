"use client"

import type { AdminMyshopStoreDTO } from "@lib/data/themes"
import {
  getMcpApp,
  type ConnectedMcpApp,
  type McpAppId,
  type McpServerStatus,
} from "@modules/theme-studio/lib/mcp-apps"
import {
  Cable,
  Plug,
  Plus,
  RefreshCw,
  TriangleAlert,
  Unplug,
} from "lucide-react"
import CopyButton from "./copy-button"
import McpAppLogo from "./mcp-app-logo"

type AppsViewProps = {
  activeStore: AdminMyshopStoreDTO | null
  mcpUrl: string
  status: McpServerStatus
  isChecking: boolean
  connectedApps: ConnectedMcpApp[]
  busyAppId: McpAppId | null
  onOpenConnect: (appId?: McpAppId) => void
  onRefresh: () => void
  onDisconnect: (appId: McpAppId) => void
}

function formatConnectedAt(iso: string) {
  try {
    return new Intl.DateTimeFormat("pt-AO", {
      day: "2-digit",
      month: "short",
    }).format(new Date(iso))
  } catch {
    return "agora"
  }
}

function formatCheckedAt(iso: string) {
  try {
    return new Intl.DateTimeFormat("pt-PT", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso))
  } catch {
    return ""
  }
}

function StatusPill({
  status,
  isChecking,
}: {
  status: McpServerStatus
  isChecking: boolean
}) {
  if (isChecking) {
    return (
      <span
        role="status"
        className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F4F5] px-2.5 py-1 text-[11px] font-medium text-[#52525B]"
      >
        <span
          aria-hidden="true"
          className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#A1A1AA]"
        />
        A verificar
      </span>
    )
  }
  if (status.online) {
    return (
      <span
        role="status"
        className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F3EC] px-2.5 py-1 text-[11px] font-medium text-[#1E6B45]"
      >
        <span
          aria-hidden="true"
          className="h-1.5 w-1.5 rounded-full bg-[#1E6B45]"
        />
        Online
      </span>
    )
  }
  return (
    <span
      role="status"
      className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF2F2] px-2.5 py-1 text-[11px] font-medium text-[#B91C1C]"
    >
      <span
        aria-hidden="true"
        className="h-1.5 w-1.5 rounded-full bg-[#B91C1C]"
      />
      Sem resposta
    </span>
  )
}

export default function AppsView({
  activeStore,
  mcpUrl,
  status,
  isChecking,
  connectedApps,
  busyAppId,
  onOpenConnect,
  onRefresh,
  onDisconnect,
}: AppsViewProps) {
  const storeLabel = activeStore
    ? `${activeStore.name} · ${activeStore.slug}`
    : "Loja ativa"

  return (
    <div className="mx-auto flex w-full max-w-[1180px] flex-col gap-8 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <section className="flex flex-col gap-5">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div className="min-w-0 max-w-[560px]">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8A8A94]">
              Aplicativos e IA
            </p>
            <h2 className="mt-1.5 text-balance text-[24px] font-semibold leading-[1.2] tracking-[-0.03em] text-[#18181B] sm:text-[27px]">
              As suas IAs ligadas a esta loja
            </h2>
            <p className="mt-2 text-pretty text-[13px] leading-relaxed text-[#71717A]">
              Veja os aplicativos que já falam com a loja através do MCP e ligue
              um novo em poucos passos.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenConnect()}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-[#18181B] px-5 text-[12.5px] font-semibold text-white shadow-[0_10px_24px_-12px_rgba(24,24,27,0.65)] transition-colors hover:bg-[#2A2A2E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18181B] focus-visible:ring-offset-2"
            >
              <Plus className="h-4 w-4" strokeWidth={2.4} />
              Conectar MCP
            </button>
          </div>
        </div>

        <section
          aria-labelledby="mcp-server-title"
          aria-busy={isChecking}
          className="overflow-hidden rounded-[26px] border border-[#E5E5E8] bg-white shadow-[0_10px_35px_-18px_rgba(24,24,27,0.22)]"
        >
          <div className="flex flex-col gap-6 p-5 sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#111214] text-[#F4F4F5]">
                  <Cable className="h-5 w-5" strokeWidth={1.9} />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h3
                      id="mcp-server-title"
                      className="text-[16.5px] font-semibold tracking-[-0.02em] text-[#18181B]"
                    >
                      Servidor MCP da loja
                    </h3>
                    <StatusPill status={status} isChecking={isChecking} />
                  </div>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-[#71717A]">
                    É este endereço que cada IA usa para consultar o catálogo e
                    criar carrinhos.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onRefresh}
                disabled={isChecking}
                className="inline-flex h-9 items-center gap-2 rounded-full border border-[#E1E1E5] bg-white px-3.5 text-[12px] font-semibold text-[#27272A] transition-colors hover:bg-[#F7F7F8] disabled:cursor-wait disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18181B]"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isChecking ? "animate-spin" : ""}`}
                  strokeWidth={2.1}
                />
                {isChecking ? "A verificar" : "Verificar servidor"}
              </button>
            </div>

            <div className="flex items-center gap-3 rounded-[18px] bg-[#F6F6F7] p-1.5 pl-4">
              <span className="hidden shrink-0 font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#8A8A94] sm:inline">
                URL MCP
              </span>
              <code className="min-w-0 flex-1 truncate font-mono text-[12.5px] text-[#18181B]">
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
                    className="rounded-[16px] border border-[#EFEFF2] bg-[#FAFAFB] px-3.5 py-3"
                  >
                    <span className="block h-2.5 w-16 animate-pulse rounded bg-[#E9E9EC]" />
                    <span className="mt-2.5 block h-4 w-24 animate-pulse rounded bg-[#E4E4E8]" />
                  </div>
                ))}
                <span className="sr-only">A obter dados do servidor MCP…</span>
              </div>
            ) : status.online ? (
              <>
                <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {[
                    { label: "Protocolo", value: status.protocolVersion ?? "—", mono: true },
                    {
                      label: "Servidor",
                      value: status.serverVersion
                        ? `${status.serverName ?? "MyShop"} ${status.serverVersion}`
                        : (status.serverName ?? "—"),
                      mono: false,
                    },
                    {
                      label: "Ferramentas",
                      value: String(status.tools.length),
                      mono: true,
                    },
                    {
                      label: "Verificado",
                      value: formatCheckedAt(status.checkedAt) || "agora",
                      mono: true,
                    },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-[16px] border border-[#EFEFF2] bg-[#FAFAFB] px-3.5 py-3"
                    >
                      <dt className="text-[10.5px] font-medium uppercase tracking-[0.08em] text-[#8A8A94]">
                        {item.label}
                      </dt>
                      <dd
                        className={`mt-1 truncate text-[13px] font-semibold text-[#18181B] ${
                          item.mono ? "font-mono text-[12px] tabular-nums" : ""
                        }`}
                        title={item.value}
                      >
                        {item.value}
                      </dd>
                    </div>
                  ))}
                </dl>

                {status.tools.length > 0 && (
                  <details className="group rounded-[16px] border border-[#EFEFF2] px-4 py-3">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-lg text-[12.5px] font-medium text-[#3F3F46] outline-none focus-visible:ring-2 focus-visible:ring-[#18181B] [&::-webkit-details-marker]:hidden">
                      Ferramentas que as IAs podem usar ({status.tools.length})
                      <span className="shrink-0 whitespace-nowrap text-[11.5px] font-normal text-[#8A8A94] group-open:hidden">
                        Ver lista
                      </span>
                    </summary>
                    <ul className="mt-3 flex flex-wrap gap-1.5">
                      {status.tools.map((tool) => (
                        <li
                          key={tool.name}
                          title={tool.description}
                          className="rounded-lg bg-[#F6F6F7] px-2 py-1 font-mono text-[11px] text-[#3F3F46]"
                        >
                          {tool.name}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </>
            ) : (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-[18px] bg-[#FFF7ED] px-4 py-3.5 text-[#9A3412]"
              >
                <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="text-[12.5px] leading-relaxed">
                  <p className="font-semibold">O servidor MCP não respondeu.</p>
                  <p className="mt-0.5 text-[#C2410C]">
                    {status.error || "Tente verificar novamente dentro de momentos."}
                  </p>
                </div>
              </div>
            )}
          </div>
        </section>

        <section aria-labelledby="connected-apps-title" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0">
              <h3
                id="connected-apps-title"
                className="text-[16.5px] font-semibold tracking-[-0.02em] text-[#18181B]"
              >
                Aplicativos ligados
              </h3>
              <p className="mt-1 text-[12.5px] text-[#71717A]">
                {connectedApps.length > 0
                  ? `${connectedApps.length} ${connectedApps.length === 1 ? "aplicativo ligado" : "aplicativos ligados"} a ${storeLabel}.`
                  : "Ainda não há nenhuma IA ligada a esta loja."}
              </p>
            </div>
            {connectedApps.length > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E1E1E5] bg-white px-3 py-1 text-[11.5px] font-semibold text-[#3F3F46] tabular-nums">
                <Plug className="h-3.5 w-3.5 text-[#1E6B45]" strokeWidth={2.2} />
                {connectedApps.length}{" "}
                {connectedApps.length === 1 ? "ligado" : "ligados"}
              </span>
            )}
          </div>

          {connectedApps.length === 0 ? (
            <div className="flex flex-col items-center gap-4 rounded-[26px] border border-dashed border-[#D9D9DF] bg-white px-6 py-11 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F4F4F5] text-[#3F3F46]">
                <Plug className="h-5 w-5" strokeWidth={1.9} />
              </span>
              <div className="max-w-[460px]">
                <h4 className="text-[15px] font-semibold tracking-[-0.015em] text-[#18181B]">
                  Nenhuma IA ligada ainda
                </h4>
                <p className="mt-1.5 text-pretty text-[12.5px] leading-relaxed text-[#71717A]">
                  Use <span className="font-medium text-[#3F3F46]">Conectar MCP</span>{" "}
                  para ligar o primeiro aplicativo. A partir daí ele pode
                  consultar produtos, criar carrinhos e acompanhar encomendas
                  desta loja.
                </p>
              </div>
            </div>
          ) : (
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {connectedApps.map(({ appId, connectedAt }) => {
                const app = getMcpApp(appId)
                const busy = busyAppId === appId
                return (
                  <li
                    key={appId}
                    className="flex flex-col rounded-[22px] border border-[#E5E5E8] bg-white p-4 shadow-[0_8px_26px_-18px_rgba(24,24,27,0.25)] transition-shadow hover:shadow-[0_14px_34px_-18px_rgba(24,24,27,0.32)]"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] border border-[#ECECEF] bg-[#FAFAFB] text-[#18181B]">
                          <McpAppLogo appId={appId} size={21} />
                        </span>
                        <div className="min-w-0">
                          <h4 className="truncate text-[14px] font-semibold tracking-[-0.01em] text-[#18181B]">
                            {app.name}
                          </h4>
                          <p className="mt-0.5 text-[11.5px] text-[#8A8A94]">
                            Ligado em {formatConnectedAt(connectedAt)}
                          </p>
                        </div>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#E8F3EC] px-2 py-0.5 text-[11px] font-medium text-[#1E6B45]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#1E6B45]" />
                        Ligado
                      </span>
                    </div>

                    <p className="mt-3 flex-1 text-pretty text-[12.5px] leading-relaxed text-[#52525B]">
                      {app.blurb}
                    </p>

                    <div className="mt-4 flex items-center gap-2 border-t border-[#F1F1F3] pt-3">
                      <button
                        type="button"
                        onClick={() => onOpenConnect(appId)}
                        className="inline-flex h-8 items-center rounded-full border border-[#E1E1E5] bg-white px-3 text-[11.5px] font-semibold text-[#27272A] transition-colors hover:bg-[#F7F7F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18181B]"
                      >
                        Ver ligação
                      </button>
                      <button
                        type="button"
                        onClick={() => onDisconnect(appId)}
                        disabled={busy}
                        className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[11.5px] font-semibold text-[#71717A] transition-colors hover:bg-[#FEF2F2] hover:text-[#B91C1C] disabled:cursor-wait disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B91C1C]"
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
