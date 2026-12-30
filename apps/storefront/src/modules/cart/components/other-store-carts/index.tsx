"use client"

import { useEffect, useState } from "react"
import { useParams } from "next/navigation"
import { ArrowRight } from "@medusajs/icons"
import { convertToLocale } from "@lib/util/money"
import { AUTH_UPDATED_EVENT } from "@lib/customer-avatar"
import SmartImage from "@modules/common/components/smart-image"
import PlaceholderImage from "@modules/common/icons/placeholder-image"
import Link from "next/link"
import { normalizeTenantSlug } from "@lib/tenant"

type SharedCartItem = {
  id: string
  title: string
  product_id: string | null
  product_handle: string | null
  variant_id: string | null
  thumbnail: string | null
  quantity: number
  unit_price: number | null
  total: number | null
}

type SharedCartSummary = {
  id: string
  sales_channel_id: string | null
  store_id: string | null
  store_name: string | null
  store_slug: string | null
  currency_code: string
  subtotal: number
  total: number
  item_count: number
  items: SharedCartItem[]
}

export default function OtherStoreCarts({
  currentCartId,
}: {
  currentCartId?: string | null
}) {
  const params = useParams() as { countryCode?: string }
  const countryCode = params?.countryCode || "ao"
  const [carts, setCarts] = useState<SharedCartSummary[]>([])
  const [currentSlug, setCurrentSlug] = useState<string>("")

  useEffect(() => {
    const segments = window.location.pathname.split("/").filter(Boolean)
    const slugCandidate = normalizeTenantSlug(segments[0])
    setCurrentSlug(slugCandidate || "")

    const controller = new AbortController()
    const loadCarts = async () => {
      try {
        const res = await fetch("/api/mystore/carts", {
          method: "GET",
          credentials: "include",
          cache: "no-store",
          signal: controller.signal,
        })
        if (!res.ok) return
        const data = (await res.json()) as { carts?: SharedCartSummary[] }
        if (Array.isArray(data.carts)) {
          setCarts(data.carts)
        }
      } catch {
        // Silent background error keeps checkout/cart uninterrupted.
      }
    }

    void loadCarts()
    const handleAuth = () => void loadCarts()
    window.addEventListener(AUTH_UPDATED_EVENT, handleAuth)
    return () => {
      controller.abort()
      window.removeEventListener(AUTH_UPDATED_EVENT, handleAuth)
    }
  }, [currentCartId])

  const otherCarts = carts.filter((cart) => {
    if (currentCartId && cart.id === currentCartId) {
      return false
    }
    if (
      currentSlug &&
      cart.store_slug &&
      normalizeTenantSlug(cart.store_slug) === currentSlug
    ) {
      return false
    }
    return cart.items.length > 0
  })

  if (otherCarts.length === 0) {
    return null
  }

  return (
    <section
      className="mt-12 pt-8 border-t border-[var(--ms-border-subtle)]"
      data-testid="other-store-carts"
    >
      <div className="mb-6">
        <h2 className="text-lg font-semibold tracking-tight text-[var(--ms-fg-primary)]">
          Também nos seus carrinhos
        </h2>
        <p className="text-sm text-[var(--ms-fg-muted)] mt-1">
          Produtos guardados noutras lojas da sua conta. Cada loja finaliza o
          seu próprio pagamento e entrega.
        </p>
      </div>

      <div className="flex flex-col gap-6">
        {otherCarts.map((cart) => {
          const storeSlug = cart.store_slug
            ? normalizeTenantSlug(cart.store_slug)
            : null
          const storeLabel = cart.store_name || storeSlug || "Outra loja"
          const targetHref = storeSlug
            ? `/${storeSlug}/${countryCode}/cart`
            : `/${countryCode}/cart`

          return (
            <div
              key={cart.id}
              className="rounded-[var(--ms-radius)] border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-surface)] p-5"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--ms-border-subtle)]">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <span className="text-sm font-semibold text-[var(--ms-fg-primary)]">
                      {storeLabel}
                    </span>
                    {storeSlug && (
                      <span className="text-xs text-[var(--ms-fg-muted)] font-normal">
                        · @{storeSlug}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--ms-fg-muted)] mt-0.5 tabular-nums">
                    {cart.item_count}{" "}
                    {cart.item_count === 1 ? "item" : "itens"} ·{" "}
                    {convertToLocale({
                      amount: cart.total || cart.subtotal || 0,
                      currency_code: cart.currency_code || "aoa",
                    })}
                  </p>
                </div>

                <Link
                  href={targetHref}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ms-accent)] hover:underline whitespace-nowrap shrink-0"
                >
                  <span>Finalizar nesta loja</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <ul className="divide-y divide-[var(--ms-border-subtle)] mt-2">
                {cart.items.slice(0, 4).map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-4 py-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative w-12 h-12 rounded-md overflow-hidden bg-[var(--ms-bg-subtle)] shrink-0">
                        {item.thumbnail ? (
                          <SmartImage
                            src={item.thumbnail}
                            alt={item.title}
                            fill
                            sizes="48px"
                            className="object-contain p-1"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[var(--ms-fg-muted)]">
                            <PlaceholderImage size={16} />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[var(--ms-fg-primary)] truncate">
                          {item.title}
                        </p>
                        <p className="text-xs text-[var(--ms-fg-muted)] tabular-nums">
                          Qtd: {item.quantity}
                        </p>
                      </div>
                    </div>

                    {typeof item.total === "number" && (
                      <span className="text-sm font-medium text-[var(--ms-fg-primary)] tabular-nums shrink-0">
                        {convertToLocale({
                          amount: item.total,
                          currency_code: cart.currency_code || "aoa",
                        })}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      </div>
    </section>
  )
}
