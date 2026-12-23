"use client"

import type { AdminMyshopStoreDTO } from "@lib/data/themes"
import {
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  Command,
  Eye,
  History,
  Layers,
  LayoutGrid,
  Menu,
  MoreHorizontal,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Plug,
  PlusCircle,
  Search,
  SlidersHorizontal,
  Store,
  X,
  type LucideIcon,
} from "lucide-react"
import {
  getMcpApp,
  type ConnectedMcpApp,
} from "@modules/theme-studio/lib/mcp-apps"
import React, { useEffect, useMemo, useRef, useState } from "react"
import McpAppLogo from "../apps/mcp-app-logo"
import { SidebarAppsSkeleton } from "../skeletons"

export type CommandAction = {
  id: string
  label: string
  group: string
  keywords?: string
  icon: LucideIcon
  onSelect: () => void
}

type StoreAdminShellProps = {
  stores: AdminMyshopStoreDTO[]
  activeStore: AdminMyshopStoreDTO | null
  onEdit?: (panel?: "sections" | "theme") => void
  onOpenStores: () => void
  onOpenHistory: () => void
  onPreviewLive: () => void
  onPreviewDraft: () => void
  onGoHome: () => void
  onScrollToCatalog: () => void
  section?: "store" | "apps"
  connectedApps?: ConnectedMcpApp[]
  appsBusy?: boolean
  onOpenApps?: () => void
  onOpenConnectMcp?: () => void
  commands: CommandAction[]
  children: React.ReactNode
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("")
}

export default function StoreAdminShell({
  stores,
  activeStore,
  onEdit,
  onOpenStores,
  onOpenHistory,
  onPreviewLive,
  onPreviewDraft,
  onGoHome,
  onScrollToCatalog,
  section = "store",
  connectedApps = [],
  appsBusy = false,
  onOpenApps,
  onOpenConnectMcp,
  commands,
  children,
}: StoreAdminShellProps) {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [appsExpanded, setAppsExpanded] = useState(true)
  const [commandOpen, setCommandOpen] = useState(false)
  const [commandQuery, setCommandQuery] = useState("")
  const [moreOpen, setMoreOpen] = useState(false)
  const moreRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault()
        setCommandOpen((value) => !value)
        setCommandQuery("")
      }
      if (event.key === "Escape") {
        setCommandOpen(false)
        setMoreOpen(false)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  useEffect(() => {
    if (!moreOpen) return
    const onPointerDown = (event: PointerEvent) => {
      if (
        moreRef.current &&
        !moreRef.current.contains(event.target as Node)
      ) {
        setMoreOpen(false)
      }
    }
    window.addEventListener("pointerdown", onPointerDown)
    return () => window.removeEventListener("pointerdown", onPointerDown)
  }, [moreOpen])

  const filteredCommands = useMemo(() => {
    const q = commandQuery.trim().toLowerCase()
    if (!q) return commands
    return commands.filter((command) =>
      `${command.label} ${command.group} ${command.keywords ?? ""}`
        .toLowerCase()
        .includes(q)
    )
  }, [commands, commandQuery])

  const groupedCommands = useMemo(() => {
    const groups = new Map<string, CommandAction[]>()
    for (const command of filteredCommands) {
      const list = groups.get(command.group) ?? []
      list.push(command)
      groups.set(command.group, list)
    }
    return Array.from(groups.entries())
  }, [filteredCommands])

  const runCommand = (command: CommandAction) => {
    setCommandOpen(false)
    setCommandQuery("")
    command.onSelect()
  }

  const sidebarContent = (
    <div className="flex h-full min-h-0 flex-col bg-[#111214] text-[#F4F4F5]">
      <div
        className={`flex h-16 shrink-0 items-center ${
          collapsed ? "justify-center px-0" : "justify-between px-4"
        }`}
      >
        <button
          type="button"
          onClick={onOpenStores}
          className="flex items-center gap-2.5 rounded-xl p-1.5 text-left outline-none transition-opacity hover:opacity-[0.85] focus-visible:ring-2 focus-visible:ring-white/40"
          aria-label="MyShop — gerir lojas"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-[#F4F4F5] text-[#111214]">
            <svg
              viewBox="0 0 36 36"
              fill="none"
              className="h-5 w-5"
              aria-hidden="true"
            >
              <path
                d="M12.5 9V7C12.5 4.5 14.5 2.5 17 2.5H19C21.5 2.5 23.5 4.5 23.5 7V9"
                stroke="currentColor"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
              <rect
                x="5"
                y="9.5"
                width="26"
                height="23"
                rx="7"
                fill="currentColor"
              />
              <path
                d="M11.5 26V15.5L18 21.5L24.5 15.5V26"
                stroke="#F4F4F5"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          {!collapsed && (
            <span className="text-[17px] font-semibold tracking-[-0.035em]">
              MyShop
            </span>
          )}
        </button>
        {!collapsed && (
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            className="hidden h-8 w-8 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-white/[0.08] hover:text-white lg:flex"
            aria-label="Recolher menu lateral"
          >
            <PanelLeftClose className="h-[17px] w-[17px]" />
          </button>
        )}
      </div>

      {collapsed && (
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          className="mx-auto mt-1 hidden h-8 w-8 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-white/[0.08] hover:text-white lg:flex"
          aria-label="Expandir menu lateral"
        >
          <PanelLeftOpen className="h-[17px] w-[17px]" />
        </button>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        <button
          type="button"
          onClick={() => {
            setCommandOpen(true)
            setCommandQuery("")
          }}
          className={`mt-2 flex h-10 w-full items-center rounded-xl bg-white/[0.065] text-zinc-400 transition-colors hover:bg-white/[0.1] hover:text-zinc-200 ${
            collapsed ? "justify-center px-0" : "justify-between px-3"
          }`}
          aria-label="Pesquisar (Ctrl K)"
        >
          <span className="flex items-center gap-2.5">
            <Search className="h-4 w-4" />
            {!collapsed && <span className="text-[12.5px]">Pesquisar</span>}
          </span>
          {!collapsed && (
            <span className="rounded-md border border-white/10 px-1.5 py-0.5 text-[10px] font-medium text-zinc-500">
              ⌘K
            </span>
          )}
        </button>

        <nav aria-label="Navegação principal" className="mt-4 space-y-1">
          {[
            {
              label: "Início",
              icon: LayoutGrid,
              onClick: onGoHome,
              hint: "Ir para temas",
            },
            ...(onEdit
              ? [
                  {
                    label: "Editor de tema",
                    icon: SlidersHorizontal,
                    onClick: () => onEdit(),
                    hint: "Personalizar",
                  },
                ]
              : []),
            {
              label: "Lojas",
              icon: Store,
              onClick: onOpenStores,
              hint: "Gerir lojas",
            },
            {
              label: "Histórico",
              icon: History,
              onClick: onOpenHistory,
              hint: "Publicações",
            },
            ...(onOpenApps
              ? [
                  {
                    label: "Aplicativos",
                    icon: Plug,
                    onClick: onOpenApps,
                    hint: "Apps e MCP",
                  },
                ]
              : []),
          ].map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.label}
                type="button"
                title={collapsed ? item.label : undefined}
                onClick={() => {
                  setMobileOpen(false)
                  item.onClick()
                }}
                className={`flex h-10 w-full items-center rounded-xl text-[13px] font-medium text-zinc-400 transition-colors hover:bg-white/[0.065] hover:text-white ${
                  collapsed ? "justify-center px-0" : "gap-3 px-3"
                }`}
              >
                <Icon className="h-[17px] w-[17px] shrink-0" strokeWidth={1.9} />
                {!collapsed && <span>{item.label}</span>}
              </button>
            )
          })}
        </nav>

        {!collapsed && (
          <div className="mt-6">
            <div className="flex items-center justify-between px-3 pb-2">
              <span className="text-[10.5px] font-medium uppercase tracking-[0.1em] text-zinc-600">
                Canais de vendas
              </span>
              <ChevronDown className="h-3 w-3 text-zinc-600" />
            </div>
            <div className="rounded-2xl bg-white/[0.055] p-1.5">
              <button
                type="button"
                onClick={onGoHome}
                className="flex w-full items-center gap-2.5 rounded-xl bg-white/[0.09] px-2.5 py-2.5 text-left text-[13px] font-medium text-white"
              >
                <Store className="h-[16px] w-[16px]" strokeWidth={1.9} />
                <span className="flex-1">Loja virtual</span>
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              </button>
              <div className="mt-1 space-y-0.5 pl-3">
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false)
                    onScrollToCatalog()
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-[12px] font-medium text-white transition-colors hover:bg-white/[0.06]"
                >
                  Temas
                  <Palette className="h-3.5 w-3.5 text-zinc-500" />
                </button>
                {onEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false)
                      onEdit("theme")
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-[12px] text-zinc-400 transition-colors hover:bg-white/[0.06] hover:text-white"
                  >
                    Aparência
                    <Layers className="h-3.5 w-3.5 text-zinc-600" />
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {collapsed && (
          <div className="mt-4 flex flex-col items-center gap-1">
            <button
              type="button"
              title="Aplicativos"
              aria-label="Aplicativos"
              onClick={() => onOpenApps?.()}
              className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors hover:bg-white/[0.065] hover:text-white ${
                section === "apps"
                  ? "bg-white/[0.09] text-white"
                  : "text-zinc-400"
              }`}
            >
              <Plug className="h-[17px] w-[17px]" strokeWidth={1.9} />
            </button>
            <button
              type="button"
              title="Conectar MCP"
              aria-label="Conectar MCP"
              onClick={() => onOpenConnectMcp?.()}
              className="flex h-10 w-10 items-center justify-center rounded-xl text-zinc-400 transition-colors hover:bg-white/[0.065] hover:text-white"
            >
              <PlusCircle className="h-[17px] w-[17px]" strokeWidth={1.9} />
            </button>
          </div>
        )}

        {!collapsed && (
          <div className="mt-6">
            <button
              type="button"
              onClick={() => setAppsExpanded((value) => !value)}
              aria-expanded={appsExpanded}
              aria-controls="myshop-sidebar-apps"
              className="flex w-full items-center justify-between rounded-lg px-3 pb-2 text-[10.5px] font-medium uppercase tracking-[0.1em] text-zinc-500 transition-colors hover:text-zinc-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
            >
              <span className="flex items-center gap-2">
                Apps
                {connectedApps.length > 0 && (
                  <span className="rounded-md bg-white/[0.08] px-1.5 py-0.5 text-[9.5px] font-semibold tracking-normal text-zinc-300 tabular-nums">
                    {connectedApps.length}
                  </span>
                )}
              </span>
              <ChevronDown
                className={`h-3 w-3 transition-transform ${
                  appsExpanded ? "" : "-rotate-90"
                }`}
              />
            </button>
            {appsExpanded && (
              <div id="myshop-sidebar-apps" className="space-y-0.5">
                {appsBusy ? (
                  <SidebarAppsSkeleton />
                ) : (
                  connectedApps.map(({ appId }) => {
                    const app = getMcpApp(appId)
                    return (
                      <button
                        key={appId}
                        type="button"
                        onClick={() => {
                          setMobileOpen(false)
                          onOpenApps?.()
                        }}
                        className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[12px] font-medium transition-colors ${
                          section === "apps"
                            ? "text-zinc-200 hover:bg-white/[0.06] hover:text-white"
                            : "text-zinc-400 hover:bg-white/[0.06] hover:text-white"
                        }`}
                      >
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white text-[9px] font-semibold text-[#18181B]">
                          <McpAppLogo appId={appId} size={15} />
                        </span>
                        <span className="min-w-0 flex-1 truncate">{app.name}</span>
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400"
                          aria-label="Ligado"
                        />
                      </button>
                    )
                  })
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false)
                    onOpenConnectMcp?.()
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[12px] font-medium text-zinc-400 transition-colors hover:bg-white/[0.06] hover:text-white"
                >
                  <PlusCircle className="h-[17px] w-[17px] shrink-0" strokeWidth={1.9} />
                  Adicionar
                </button>
              </div>
            )}
          </div>
        )}

        {!collapsed && (
          <div className="mt-6">
            <div className="px-3 pb-2 text-[10.5px] font-medium uppercase tracking-[0.1em] text-zinc-600">
              Loja ativa
            </div>
            <div className="space-y-0.5">
              {stores.slice(0, 4).map((store) => {
                const active = store.id === activeStore?.id
                return (
                  <button
                    key={store.id}
                    type="button"
                    onClick={() => {
                      setMobileOpen(false)
                      onOpenStores()
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[12px] transition-colors ${
                      active
                        ? "bg-white/[0.06] text-white"
                        : "text-zinc-500 hover:bg-white/[0.04] hover:text-zinc-200"
                    }`}
                  >
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[9px] font-semibold ${
                        active
                          ? "bg-[#F4F4F5] text-[#111214]"
                          : "bg-white/[0.08] text-zinc-400"
                      }`}
                    >
                      {initials(store.name)}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{store.name}</span>
                    {active && <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />}
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </div>

      <div className="shrink-0 border-t border-white/[0.07] p-3">
        <button
          type="button"
          onClick={() => {
            setMobileOpen(false)
            onOpenStores()
          }}
          className={`flex w-full items-center rounded-2xl bg-white/[0.055] transition-colors hover:bg-white/[0.09] ${
            collapsed ? "justify-center p-2" : "gap-2.5 px-2.5 py-2.5"
          }`}
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[#E8B4F2] text-[11px] font-bold text-[#3C1B45]">
            {activeStore ? initials(activeStore.name) : "MS"}
          </span>
          {!collapsed && (
            <>
              <span className="min-w-0 flex-1 text-left">
                <span className="block truncate text-[12.5px] font-medium text-white">
                  {activeStore?.name ?? "Sem loja"}
                </span>
                <span className="mt-0.5 block text-[10.5px] text-zinc-500">
                  {activeStore ? `/${activeStore.slug}` : "Escolher loja"}
                </span>
              </span>
              <ChevronDown className="h-4 w-4 text-zinc-500" />
            </>
          )}
        </button>
      </div>
    </div>
  )

  return (
    <div className="theme-admin-shell fixed inset-0 z-[200] flex overflow-hidden bg-[#F6F6F7] text-[#18181B]">
      <aside
        className={`hidden h-full shrink-0 transition-[width] duration-200 lg:block ${
          collapsed ? "w-[72px]" : "w-[248px]"
        }`}
      >
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-[250] lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-black/[0.45] backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
            aria-label="Fechar menu"
          />
          <aside className="relative h-full w-[276px] shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 z-10 flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/10 hover:text-white"
              aria-label="Fechar menu"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="relative z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[#E9E9EC] bg-white px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-xl text-[#3F3F46] transition-colors hover:bg-[#F4F4F5] lg:hidden"
              aria-label="Abrir menu"
            >
              <Menu className="h-[18px] w-[18px]" />
            </button>
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                section === "apps"
                  ? "bg-[#111214] text-[#F4F4F5]"
                  : "bg-[#E8F3EC] text-[#1E6B45]"
              }`}
            >
              {section === "apps" ? (
                <Plug className="h-[16px] w-[16px]" strokeWidth={2} />
              ) : (
                <Store className="h-[17px] w-[17px]" strokeWidth={2.1} />
              )}
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-[15px] font-semibold tracking-[-0.02em] text-[#18181B]">
                {section === "apps" ? "Aplicativos" : "Loja virtual"}
              </h1>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onPreviewLive}
              disabled={!activeStore}
              className="inline-flex h-9 items-center gap-2 rounded-full border border-[#E1E1E5] bg-white px-4 text-[12.5px] font-semibold text-[#27272A] shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-colors hover:bg-[#F7F7F8] disabled:opacity-50"
            >
              <Eye className="h-[15px] w-[15px]" />
              <span className="hidden sm:inline">Pré-visualizar loja</span>
              <span className="sm:hidden">Pré-visualizar</span>
            </button>

            <div className="relative" ref={moreRef}>
              <button
                type="button"
                onClick={() => setMoreOpen((value) => !value)}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E1E1E5] bg-white text-[#3F3F46] transition-colors hover:bg-[#F7F7F8]"
                aria-label="Mais ações"
                aria-expanded={moreOpen}
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>
              {moreOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-11 z-50 w-60 rounded-2xl border border-[#ECECEF] bg-white p-2 shadow-[0_18px_50px_-16px_rgba(15,23,42,0.24)]"
                >
                  {[
                    {
                      label: "Abrir loja pública",
                      icon: ArrowUpRight,
                      onClick: onPreviewLive,
                    },
                    {
                      label: "Pré-visualizar rascunho",
                      icon: Eye,
                      onClick: onPreviewDraft,
                    },
                    {
                      label: "Histórico de publicações",
                      icon: History,
                      onClick: onOpenHistory,
                    },
                    {
                      label: "Mudar de loja",
                      icon: Store,
                      onClick: onOpenStores,
                    },
                  ].map((item) => {
                    const Icon = item.icon
                    return (
                      <button
                        key={item.label}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMoreOpen(false)
                          item.onClick()
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[12.5px] font-medium text-[#27272A] transition-colors hover:bg-[#F4F4F5]"
                      >
                        <Icon className="h-4 w-4 text-[#71717A]" />
                        {item.label}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="min-h-0 flex-1 overflow-y-auto bg-[#F6F6F7]">
          {children}
        </main>
      </div>

      {commandOpen && (
        <div
          className="fixed inset-0 z-[320] flex items-start justify-center bg-black/[0.35] px-4 pt-[12vh] backdrop-blur-[2px]"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setCommandOpen(false)
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Pesquisar na MyShop"
            className="w-full max-w-[620px] overflow-hidden rounded-[22px] border border-white/60 bg-white shadow-[0_32px_90px_-24px_rgba(15,23,42,0.45)]"
          >
            <div className="flex items-center gap-3 border-b border-[#EFEFF2] px-4 py-3.5">
              <Search className="h-[18px] w-[18px] shrink-0 text-[#71717A]" />
              <input
                autoFocus
                type="text"
                value={commandQuery}
                onChange={(event) => setCommandQuery(event.target.value)}
                placeholder="Pesquisar na loja virtual..."
                className="min-w-0 flex-1 bg-transparent text-[14px] text-[#18181B] outline-none placeholder:text-[#A1A1AA]"
              />
              <button
                type="button"
                onClick={() => setCommandOpen(false)}
                className="rounded-lg border border-[#E4E4E7] px-1.5 py-0.5 text-[10px] font-medium text-[#71717A]"
              >
                ESC
              </button>
            </div>
            <div className="max-h-[54vh] overflow-y-auto p-2">
              {groupedCommands.length === 0 ? (
                <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
                  <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#F4F4F5] text-[#71717A]">
                    <Search className="h-4 w-4" />
                  </span>
                  <p className="text-[13px] font-medium text-[#27272A]">
                    Sem resultados para &ldquo;{commandQuery}&rdquo;
                  </p>
                  <p className="text-[11.5px] text-[#71717A]">
                    Tente um nome de secção, tema ou loja.
                  </p>
                </div>
              ) : (
                groupedCommands.map(([group, items]) => (
                  <div key={group} className="mb-1.5 last:mb-0">
                    <div className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#A1A1AA]">
                      {group}
                    </div>
                    {items.map((command) => {
                      const Icon = command.icon
                      return (
                        <button
                          key={command.id}
                          type="button"
                          onClick={() => runCommand(command)}
                          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] text-[#27272A] transition-colors hover:bg-[#F4F4F5]"
                        >
                          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#F4F4F5] text-[#52525B]">
                            <Icon className="h-3.5 w-3.5" />
                          </span>
                          <span className="min-w-0 flex-1 truncate font-medium">
                            {command.label}
                          </span>
                          <ChevronRight className="h-3.5 w-3.5 text-[#C4C4CC]" />
                        </button>
                      )
                    })}
                  </div>
                ))
              )}
            </div>
            <div className="flex items-center justify-between border-t border-[#EFEFF2] bg-[#FAFAFB] px-4 py-2.5 text-[10.5px] text-[#8A8A94]">
              <span className="inline-flex items-center gap-1.5">
                <Command className="h-3 w-3" />
                Atalho rápido
              </span>
              <span>{stores.length} lojas disponíveis</span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
