import { toast } from "@medusajs/ui"
import { useEffect, useRef, useState } from "react"
import { Bell, CheckCircle2, ExternalLink, MessageCircle } from "../icons"
import { sdk } from "../../lib/client"

type AlertOrderItem = {
  id: string
  display_id: number | string | null
  channel: "whatsapp" | "storefront"
  stage: string
  status: string
  payment_status: string
  fulfillment_status: string
  customer_name: string
  customer_phone: string | null
  city: string | null
  total_formatted: string
  is_new: boolean
  is_pending_completion: boolean
  created_at: string | null
}

type OrderAlertsResponse = {
  store_id?: string
  unseen_count: number
  pending_completion_count: number
  last_order_at: string | null
  merchant_whatsapp_configured: boolean
  new_orders: AlertOrderItem[]
  checked_at: string
}

const LAST_SEEN_KEY = "myshop_admin_orders_last_seen_at"
const POLL_INTERVAL_MS = 30_000

function readLastSeen(): string | null {
  try {
    return window.localStorage.getItem(LAST_SEEN_KEY)
  } catch {
    return null
  }
}

function writeLastSeen(iso: string): void {
  try {
    window.localStorage.setItem(LAST_SEEN_KEY, iso)
  } catch {
    // ignore storage errors
  }
}

export const OrderAlertIndicator = () => {
  const [data, setData] = useState<OrderAlertsResponse | null>(null)
  const [open, setOpen] = useState(false)
  const knownIdsRef = useRef<Set<string>>(new Set())
  const initializedRef = useRef(false)
  const containerRef = useRef<HTMLDivElement | null>(null)

  const fetchAlerts = async (notifyOnNew: boolean) => {
    try {
      const since = readLastSeen()
      const query = since ? `?since=${encodeURIComponent(since)}` : ""
      const res = await sdk.client.fetch<OrderAlertsResponse>(
        `/admin/mystore/orders/alerts${query}`,
        { method: "GET" }
      )

      if (res?.new_orders) {
        if (initializedRef.current && notifyOnNew) {
          for (const order of res.new_orders) {
            if (order.is_new && !knownIdsRef.current.has(order.id)) {
              const ref = order.display_id ? `#${order.display_id}` : order.id.slice(-6)
              const channelLabel =
                order.channel === "whatsapp" ? "WhatsApp" : "Loja Online"
              toast.success(
                `Novo pedido ${ref} (${channelLabel}) — ${order.customer_name} • ${order.total_formatted}`
              )
            }
          }
        }
        for (const order of res.new_orders) {
          knownIdsRef.current.add(order.id)
        }
        initializedRef.current = true
      }
      setData(res)
    } catch {
      // silent background polling failure
    }
  }

  useEffect(() => {
    void fetchAlerts(false)
    const timer = window.setInterval(() => {
      void fetchAlerts(true)
    }, POLL_INTERVAL_MS)
    return () => window.clearInterval(timer)
  }, [])

  // Subscribe to real-time SSE stream for instant new-order alerts.
  useEffect(() => {
    const storeId = data?.store_id
    if (!storeId || typeof EventSource === "undefined") {
      return
    }
    const source = new EventSource(
      `/admin/mystore/events?store_id=${encodeURIComponent(storeId)}`,
      { withCredentials: true }
    )
    const handleOrderEvent = () => {
      void fetchAlerts(true)
    }
    source.addEventListener("order.placed", handleOrderEvent)
    source.addEventListener("order.updated", () => {
      void fetchAlerts(false)
    })
    return () => {
      source.close()
    }
  }, [data?.store_id])

  // Close popover on outside click.
  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false)
      }
    }
    document.addEventListener("mousedown", onPointerDown)
    return () => document.removeEventListener("mousedown", onPointerDown)
  }, [open])

  const badgeCount = data?.unseen_count ?? 0
  const pendingCount = data?.pending_completion_count ?? 0
  const displayOrders = data?.new_orders ?? []

  const markAllSeen = () => {
    const now = new Date().toISOString()
    writeLastSeen(now)
    setData((prev) =>
      prev
        ? {
            ...prev,
            unseen_count: 0,
            new_orders: prev.new_orders.map((o) => ({ ...o, is_new: false })),
          }
        : prev
    )
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Alertas de pedidos"
        title={
          badgeCount > 0
            ? `${badgeCount} novo(s) pedido(s)`
            : pendingCount > 0
              ? `${pendingCount} pedido(s) por concluir`
              : "Sem novos pedidos"
        }
        className="relative inline-flex h-8 items-center gap-1.5 rounded-[9px] border border-[var(--border-base)] bg-[var(--bg-base)] px-2.5 text-[12px] font-medium text-[var(--fg-base)] transition-colors hover:bg-[var(--bg-subtle)] cursor-pointer"
      >
        <Bell className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Pedidos</span>
        {badgeCount > 0 ? (
          <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-emerald-600 px-1 text-[10px] font-bold text-white tabular-nums">
            {badgeCount > 9 ? "9+" : badgeCount}
          </span>
        ) : pendingCount > 0 ? (
          <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-white tabular-nums">
            {pendingCount > 9 ? "9+" : pendingCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="absolute right-0 top-10 z-50 w-80 overflow-hidden rounded-xl border border-[var(--border-base)] bg-[var(--bg-base)] shadow-xl">
          <div className="flex items-center justify-between border-b border-[var(--border-base)] px-3.5 py-2.5">
            <div>
              <p className="text-[12.5px] font-semibold text-[var(--fg-base)]">
                Monitor de Pedidos
              </p>
              <p className="text-[11px] text-[var(--fg-subtle)]">
                {pendingCount > 0
                  ? `${pendingCount} por concluir (Entregue e Pago)`
                  : "Tudo em dia"}
              </p>
            </div>
            {badgeCount > 0 ? (
              <button
                type="button"
                onClick={markAllSeen}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-50 cursor-pointer"
              >
                <CheckCircle2 className="h-3 w-3" />
                Marcar lidos
              </button>
            ) : null}
          </div>

          {!data?.merchant_whatsapp_configured ? (
            <a
              href="/app/settings/payments"
              className="flex items-center gap-2 border-b border-[var(--border-base)] bg-amber-50 px-3.5 py-2 text-[11.5px] text-amber-900 hover:bg-amber-100"
            >
              <MessageCircle className="h-3.5 w-3.5 shrink-0" />
              <span>Configure o WhatsApp da loja para receber alertas.</span>
            </a>
          ) : null}

          <div className="max-h-72 divide-y divide-[var(--border-base)] overflow-y-auto">
            {displayOrders.length === 0 ? (
              <p className="px-4 py-6 text-center text-[12px] text-[var(--fg-subtle)]">
                Nenhum pedido pendente no momento.
              </p>
            ) : (
              displayOrders.map((order) => {
                const ref = order.display_id
                  ? `#${order.display_id}`
                  : order.id.slice(-6)
                return (
                  <a
                    key={order.id}
                    href={`/app/orders/${encodeURIComponent(order.id)}`}
                    onClick={() => setOpen(false)}
                    className="flex items-start justify-between gap-2 px-3.5 py-2.5 transition-colors hover:bg-[var(--bg-subtle)]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[12.5px] font-semibold text-[var(--fg-base)]">
                          Pedido {ref}
                        </span>
                        {order.channel === "whatsapp" ? (
                          <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                            WhatsApp
                          </span>
                        ) : null}
                        {order.is_new ? (
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        ) : null}
                      </div>
                      <p className="truncate text-[11.5px] text-[var(--fg-muted)]">
                        {order.customer_name}
                        {order.city ? ` • ${order.city}` : ""}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end">
                      <span className="text-[12px] font-semibold text-[var(--fg-base)] tabular-nums">
                        {order.total_formatted}
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-[10.5px] text-[var(--fg-subtle)]">
                        Abrir
                        <ExternalLink className="h-2.5 w-2.5" />
                      </span>
                    </div>
                  </a>
                )
              })
            )}
          </div>
        </div>
      ) : null}
    </div>
  )
}
