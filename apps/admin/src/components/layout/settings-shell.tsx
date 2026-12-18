import { useState, type ReactNode } from "react"
import { Link, useLocation } from "react-router-dom"
import {
  ArrowLeft,
  CreditCard,
  KeyRound,
  MapPin,
  Plug,
  Search,
  Settings,
  Store,
  Truck,
  Users,
} from "lucide-react"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

const SETTINGS_MENU = [
  { label: "Geral", href: "/configuracoes", icon: Settings, exact: true },
  { label: "Equipa e utilizadores", href: "/configuracoes/utilizadores", icon: Users },
  { label: "Pagamentos", href: "/configuracoes/pagamentos", icon: CreditCard },
  { label: "Frete e entrega", href: "/configuracoes/envios", icon: Truck },
  { label: "Locais de estoque", href: "/configuracoes/locais", icon: MapPin },
  { label: "Chaves de API", href: "/configuracoes/chaves-api", icon: KeyRound },
  { label: "Lojas Multi-Tenant", href: "/configuracoes/lojas", icon: Store },
  { label: "Integrações MyShop", href: "/configuracoes/integracoes", icon: Plug },
]

export function SettingsShell({ children }: { children: ReactNode }) {
  const location = useLocation()
  const [filter, setFilter] = useState("")

  const items = SETTINGS_MENU.filter((item) =>
    item.label.toLowerCase().includes(filter.trim().toLowerCase())
  )

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-4 flex items-center gap-2">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 rounded-lg border border-border-base bg-surface px-2.5 py-1 text-[12px] font-medium text-fg-subtle hover:bg-surface-subtle hover:text-fg-base transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Voltar ao painel
        </Link>
        <span className="text-[12px] text-fg-muted">/</span>
        <span className="text-[13px] font-semibold text-fg-base">
          Configurações
        </span>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[240px_1fr]">
        <aside className="rounded-xl border border-border-base bg-surface p-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] h-fit">
          <div className="mb-2">
            <Input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filtrar definições..."
              prefixSlot={<Search className="h-3.5 w-3.5" />}
            />
          </div>
          <nav className="space-y-0.5">
            {items.map((item) => {
              const Icon = item.icon
              const active = item.exact
                ? location.pathname === item.href
                : location.pathname.startsWith(item.href)
              return (
                <Link
                  key={item.href}
                  to={item.href}
                  className={cn(
                    "flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-colors",
                    active
                      ? "bg-surface-hover text-fg-base font-semibold"
                      : "text-fg-subtle hover:bg-surface-subtle hover:text-fg-base"
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                  <span className="truncate">{item.label}</span>
                </Link>
              )
            })}
          </nav>
        </aside>

        <div className="min-w-0 space-y-5">{children}</div>
      </div>
    </div>
  )
}
