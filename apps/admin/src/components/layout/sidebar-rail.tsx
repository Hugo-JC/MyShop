import type { ReactNode } from "react"
import { Link, useLocation } from "react-router-dom"
import {
  BarChart3,
  ChevronsUpDown,
  Globe,
  Home,
  LogOut,
  Package,
  Percent,
  Search,
  Settings,
  ShoppingBag,
  Store,
  Users,
} from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useAuth } from "@/context/auth-context"
import { cn } from "@/lib/utils"

type NavSubItem = {
  label: string
  href: string
}

type NavItem = {
  label: string
  href: string
  icon: ReactNode
  matchPrefixes?: string[]
  children?: NavSubItem[]
}

const NAV_ITEMS: NavItem[] = [
  {
    label: "Início",
    href: "/",
    icon: <Home className="h-4 w-4" strokeWidth={1.75} />,
  },
  {
    label: "Pedidos",
    href: "/pedidos",
    icon: <ShoppingBag className="h-4 w-4" strokeWidth={1.75} />,
    matchPrefixes: ["/pedidos", "/rascunhos"],
    children: [{ label: "Rascunhos", href: "/rascunhos" }],
  },
  {
    label: "Produtos",
    href: "/produtos",
    icon: <Package className="h-4 w-4" strokeWidth={1.75} />,
    matchPrefixes: ["/produtos", "/colecoes", "/estoque"],
    children: [
      { label: "Coleções", href: "/colecoes" },
      { label: "Estoque", href: "/estoque" },
    ],
  },
  {
    label: "Clientes",
    href: "/clientes",
    icon: <Users className="h-4 w-4" strokeWidth={1.75} />,
    matchPrefixes: ["/clientes"],
  },
  {
    label: "Descontos",
    href: "/descontos",
    icon: <Percent className="h-4 w-4" strokeWidth={1.75} />,
    matchPrefixes: ["/descontos"],
  },
  {
    label: "Mercados",
    href: "/mercados",
    icon: <Globe className="h-4 w-4" strokeWidth={1.75} />,
    matchPrefixes: ["/mercados"],
    children: [
      { label: "Listas de preços", href: "/mercados/listas-precos" },
      { label: "Canais de venda", href: "/mercados/canais" },
    ],
  },
  {
    label: "Análises",
    href: "/analises",
    icon: <BarChart3 className="h-4 w-4" strokeWidth={1.75} />,
    matchPrefixes: ["/analises"],
  },
]

export function SidebarRail({
  onOpenSearch,
  onNavigate,
}: {
  onOpenSearch: () => void
  onNavigate?: () => void
}) {
  const location = useLocation()
  const { user, activeStoreName, mode, logout } = useAuth()

  const isRouteActive = (item: NavItem) => {
    if (item.href === "/") return location.pathname === "/"
    if (item.matchPrefixes) {
      return item.matchPrefixes.some((prefix) =>
        location.pathname.startsWith(prefix)
      )
    }
    return location.pathname.startsWith(item.href)
  }

  return (
    <aside className="flex h-full w-60 flex-col bg-rail-bg text-rail-fg select-none">
      {/* Store switcher & operator menu */}
      <div className="px-2.5 pt-3 pb-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-rail-surface transition-colors cursor-pointer"
            >
              <div className="flex min-w-0 items-center gap-2">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#36A364] text-[11px] font-bold text-white">
                  {activeStoreName.slice(0, 2).toUpperCase()}
                </span>
                <span className="truncate text-[13px] font-semibold text-white">
                  {activeStoreName}
                </span>
              </div>
              <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-rail-muted" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-56">
            <DropdownMenuLabel>
              {user?.email || "Operador"}
            </DropdownMenuLabel>
            <DropdownMenuItem asChild>
              <Link to="/configuracoes/lojas" onClick={onNavigate}>
                Gerir lojas ({mode === "sandbox" ? "Sandbox" : "Live"})
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to="/configuracoes" onClick={onNavigate}>
                Configurações da conta
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem destructive onClick={() => void logout()}>
              <LogOut className="h-3.5 w-3.5" />
              Terminar sessão
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Global Search button (Ctrl+K) */}
        <button
          type="button"
          onClick={onOpenSearch}
          className="mt-2 flex h-8 w-full items-center justify-between rounded-lg border border-[#343434] bg-rail-surface px-2.5 text-[12px] text-rail-muted hover:border-[#454545] hover:text-white transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <Search className="h-3.5 w-3.5" strokeWidth={1.75} />
            Pesquisar
          </span>
          <kbd className="rounded bg-[#1A1A1A] px-1.5 py-0.5 font-mono text-[10px] text-rail-muted">
            Ctrl K
          </kbd>
        </button>
      </div>

      {/* Main Navigation */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-2 space-y-0.5">
        {NAV_ITEMS.map((item) => {
          const active = isRouteActive(item)
          const exactParentActive =
            item.href === "/"
              ? location.pathname === "/"
              : location.pathname === item.href ||
                (location.pathname.startsWith(item.href) &&
                  !(item.children ?? []).some((c) =>
                    location.pathname.startsWith(c.href)
                  ))

          return (
            <div key={item.href}>
              <Link
                to={item.href}
                onClick={onNavigate}
                className={cn(
                  "flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-colors",
                  exactParentActive
                    ? "bg-white text-rail-bg shadow-xs"
                    : active
                      ? "bg-rail-active text-white"
                      : "text-rail-fg/85 hover:bg-rail-surface hover:text-white"
                )}
              >
                <span
                  className={cn(
                    exactParentActive ? "text-rail-bg" : "text-rail-muted"
                  )}
                >
                  {item.icon}
                </span>
                <span className="truncate">{item.label}</span>
              </Link>

              {active && item.children?.length ? (
                <div className="mt-0.5 ml-4 border-l border-[#363636] pl-2.5 space-y-0.5">
                  {item.children.map((child) => {
                    const childActive = location.pathname.startsWith(child.href)
                    return (
                      <Link
                        key={child.href}
                        to={child.href}
                        onClick={onNavigate}
                        className={cn(
                          "block rounded-md px-2 py-1 text-[12px] font-medium transition-colors",
                          childActive
                            ? "bg-rail-active text-white"
                            : "text-rail-muted hover:bg-rail-surface hover:text-white"
                        )}
                      >
                        {child.label}
                      </Link>
                    )
                  })}
                </div>
              ) : null}
            </div>
          )
        })}

        <div className="pt-4 pb-1 px-2.5">
          <p className="text-[11px] font-medium text-rail-muted/80">
            Canais de vendas
          </p>
        </div>
        <Link
          to="/configuracoes/lojas"
          onClick={onNavigate}
          className={cn(
            "flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-colors",
            location.pathname.startsWith("/configuracoes/lojas")
              ? "bg-rail-active text-white"
              : "text-rail-fg/85 hover:bg-rail-surface hover:text-white"
          )}
        >
          <Store className="h-4 w-4 text-rail-muted" strokeWidth={1.75} />
          <span className="truncate">Loja virtual</span>
        </Link>
      </nav>

      {/* Footer Settings */}
      <div className="border-t border-rail-border px-2.5 py-2.5">
        <Link
          to="/configuracoes"
          onClick={onNavigate}
          className={cn(
            "flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-colors",
            location.pathname.startsWith("/configuracoes")
              ? "bg-white text-rail-bg"
              : "text-rail-fg/85 hover:bg-rail-surface hover:text-white"
          )}
        >
          <span className="flex items-center gap-2.5">
            <Settings
              className={cn(
                "h-4 w-4",
                location.pathname.startsWith("/configuracoes")
                  ? "text-rail-bg"
                  : "text-rail-muted"
              )}
              strokeWidth={1.75}
            />
            Configurações
          </span>
          {mode === "sandbox" ? (
            <span className="rounded bg-[#333333] px-1.5 py-0.5 text-[10px] font-medium text-rail-muted">
              Sandbox
            </span>
          ) : null}
        </Link>
      </div>
    </aside>
  )
}
