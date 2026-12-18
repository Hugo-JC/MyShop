import { useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { Command } from "cmdk"
import {
  BarChart3,
  Globe,
  Home,
  Package,
  Percent,
  Search,
  Settings,
  ShoppingBag,
  Users,
} from "lucide-react"
import { Dialog, DialogContent } from "@/components/ui/dialog"
import { adminApi } from "@/lib/sdk"
import { formatMoney } from "@/lib/utils"

const QUICK_ROUTES = [
  { label: "Início", href: "/", icon: Home, group: "Navegação" },
  { label: "Pedidos", href: "/pedidos", icon: ShoppingBag, group: "Navegação" },
  { label: "Rascunhos", href: "/rascunhos", icon: ShoppingBag, group: "Navegação" },
  { label: "Produtos", href: "/produtos", icon: Package, group: "Navegação" },
  { label: "Adicionar produto", href: "/produtos/novo", icon: Package, group: "Ações rápidas" },
  { label: "Coleções", href: "/colecoes", icon: Package, group: "Navegação" },
  { label: "Estoque", href: "/estoque", icon: Package, group: "Navegação" },
  { label: "Clientes", href: "/clientes", icon: Users, group: "Navegação" },
  { label: "Descontos", href: "/descontos", icon: Percent, group: "Navegação" },
  { label: "Criar desconto", href: "/descontos/novo", icon: Percent, group: "Ações rápidas" },
  { label: "Mercados", href: "/mercados", icon: Globe, group: "Navegação" },
  { label: "Análises", href: "/analises", icon: BarChart3, group: "Navegação" },
  { label: "Configurações", href: "/configuracoes", icon: Settings, group: "Navegação" },
]

export function CommandPalette({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const navigate = useNavigate()

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        onOpenChange(!open)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [open, onOpenChange])

  const { data: products = [] } = useQuery({
    queryKey: ["products"],
    queryFn: () => adminApi.listProducts(),
    enabled: open,
  })

  const { data: orders = [] } = useQuery({
    queryKey: ["orders"],
    queryFn: () => adminApi.listOrders(),
    enabled: open,
  })

  const { data: customers = [] } = useQuery({
    queryKey: ["customers"],
    queryFn: () => adminApi.listCustomers(),
    enabled: open,
  })

  const go = (href: string) => {
    onOpenChange(false)
    navigate(href)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl p-0 [&>button]:hidden">
        <Command className="flex flex-col overflow-hidden bg-surface text-fg-base">
          <div className="flex items-center gap-2 border-b border-border-subtle px-3.5 py-2.5">
            <Search className="h-4 w-4 text-fg-muted shrink-0" strokeWidth={1.75} />
            <Command.Input
              placeholder="Pesquisar pedidos, produtos, clientes ou ecrãs..."
              className="w-full bg-transparent text-[13px] text-fg-base placeholder:text-fg-muted focus:outline-none"
              autoFocus
            />
            <kbd className="rounded border border-border-base bg-surface-subtle px-1.5 py-0.5 font-mono text-[10px] text-fg-muted">
              ESC
            </kbd>
          </div>

          <Command.List className="max-h-[360px] overflow-y-auto p-2">
            <Command.Empty className="py-8 text-center text-[13px] text-fg-subtle">
              Nenhum resultado encontrado.
            </Command.Empty>

            <Command.Group
              heading="Páginas e ações"
              className="px-1.5 py-1 text-[11px] font-medium text-fg-muted"
            >
              {QUICK_ROUTES.map((item) => {
                const Icon = item.icon
                return (
                  <Command.Item
                    key={item.href}
                    value={`${item.label} ${item.group}`}
                    onSelect={() => go(item.href)}
                    className="mt-0.5 flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] text-fg-base aria-selected:bg-surface-hover"
                  >
                    <Icon className="h-3.5 w-3.5 text-fg-subtle" strokeWidth={1.75} />
                    <span>{item.label}</span>
                  </Command.Item>
                )
              })}
            </Command.Group>

            {orders.length > 0 ? (
              <Command.Group
                heading="Pedidos recentes"
                className="mt-2 px-1.5 py-1 text-[11px] font-medium text-fg-muted"
              >
                {orders.slice(0, 6).map((order) => (
                  <Command.Item
                    key={order.id}
                    value={`Pedido #${order.display_id} ${order.email}`}
                    onSelect={() => go(`/pedidos/${order.id}`)}
                    className="mt-0.5 flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-[13px] text-fg-base aria-selected:bg-surface-hover"
                  >
                    <div className="flex items-center gap-2 truncate">
                      <ShoppingBag className="h-3.5 w-3.5 text-fg-subtle shrink-0" />
                      <span className="font-medium">#{order.display_id}</span>
                      <span className="truncate text-fg-subtle">{order.email}</span>
                    </div>
                    <span className="tabular-nums text-[12px] text-fg-subtle shrink-0">
                      {formatMoney(order.total, order.currency_code)}
                    </span>
                  </Command.Item>
                ))}
              </Command.Group>
            ) : null}

            {products.length > 0 ? (
              <Command.Group
                heading="Produtos"
                className="mt-2 px-1.5 py-1 text-[11px] font-medium text-fg-muted"
              >
                {products.slice(0, 6).map((product) => (
                  <Command.Item
                    key={product.id}
                    value={`Produto ${product.title} ${product.handle}`}
                    onSelect={() => go(`/produtos/${product.id}`)}
                    className="mt-0.5 flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-[13px] text-fg-base aria-selected:bg-surface-hover"
                  >
                    <div className="flex items-center gap-2 truncate">
                      <Package className="h-3.5 w-3.5 text-fg-subtle shrink-0" />
                      <span className="truncate">{product.title}</span>
                    </div>
                    <span className="text-[11px] text-fg-muted shrink-0">
                      {product.variants.length} var.
                    </span>
                  </Command.Item>
                ))}
              </Command.Group>
            ) : null}

            {customers.length > 0 ? (
              <Command.Group
                heading="Clientes"
                className="mt-2 px-1.5 py-1 text-[11px] font-medium text-fg-muted"
              >
                {customers.slice(0, 5).map((customer) => (
                  <Command.Item
                    key={customer.id}
                    value={`Cliente ${customer.first_name ?? ""} ${customer.last_name ?? ""} ${customer.email}`}
                    onSelect={() => go(`/clientes/${customer.id}`)}
                    className="mt-0.5 flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-[13px] text-fg-base aria-selected:bg-surface-hover"
                  >
                    <div className="flex items-center gap-2 truncate">
                      <Users className="h-3.5 w-3.5 text-fg-subtle shrink-0" />
                      <span className="truncate">
                        {[customer.first_name, customer.last_name].filter(Boolean).join(" ") ||
                          customer.email}
                      </span>
                    </div>
                    <span className="text-[11px] text-fg-muted truncate">
                      {customer.email}
                    </span>
                  </Command.Item>
                ))}
              </Command.Group>
            ) : null}
          </Command.List>
        </Command>
      </DialogContent>
    </Dialog>
  )
}
