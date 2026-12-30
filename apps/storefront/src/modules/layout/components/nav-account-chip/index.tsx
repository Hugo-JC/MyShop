"use client"

import { useCallback, useEffect, useState } from "react"
import { User } from "lucide-react"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import CustomerAvatar from "@modules/common/components/customer-avatar"
import {
  AUTH_UPDATED_EVENT,
  getCustomerDisplayName,
  type CustomerSessionInfo,
} from "@lib/customer-avatar"

type SessionResponse =
  | { authenticated: true; customer: CustomerSessionInfo }
  | { authenticated: false }

export default function NavAccountChip() {
  const [customer, setCustomer] = useState<CustomerSessionInfo | null>(null)

  const refreshSession = useCallback(async (signal?: AbortSignal) => {
    try {
      const res = await fetch("/api/mystore/session", {
        method: "GET",
        credentials: "include",
        cache: "no-store",
        signal,
      })
      if (!res.ok) {
        return
      }
      const data = (await res.json()) as SessionResponse
      if (data.authenticated && data.customer) {
        setCustomer(data.customer)
      } else {
        setCustomer(null)
      }
    } catch {
      // Silent background failure keeps browsing uninterrupted.
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      void refreshSession(controller.signal)
    }, 0)

    const handleAuthUpdated = () => {
      void refreshSession()
    }
    window.addEventListener(AUTH_UPDATED_EVENT, handleAuthUpdated)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
      window.removeEventListener(AUTH_UPDATED_EVENT, handleAuthUpdated)
    }
  }, [refreshSession])

  if (!customer) {
    return (
      <LocalizedClientLink
        className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--ms-fg-primary)] hover:opacity-75 transition-opacity whitespace-nowrap shrink-0 px-1.5 py-1 rounded-md"
        href="/account"
        data-testid="nav-account-link"
      >
        <User className="w-[18px] h-[18px]" strokeWidth={1.85} />
        <span className="hidden small:inline">Conta</span>
      </LocalizedClientLink>
    )
  }

  const displayName = getCustomerDisplayName(
    customer.first_name,
    customer.last_name,
    customer.email
  )

  return (
    <LocalizedClientLink
      className="inline-flex items-center gap-2 text-[13px] font-medium text-[var(--ms-fg-primary)] hover:opacity-80 transition-opacity whitespace-nowrap shrink-0 px-1.5 py-1 rounded-md"
      href="/account"
      data-testid="nav-account-link"
      aria-label={`Conta de ${displayName}`}
    >
      <CustomerAvatar
        firstName={customer.first_name}
        lastName={customer.last_name}
        email={customer.email}
        avatarType={customer.avatar_type}
        avatarPresetId={customer.avatar_preset_id}
        avatarUrl={customer.avatar_url}
        size="sm"
      />
      <span className="hidden small:inline max-w-[96px] truncate">
        {displayName}
      </span>
    </LocalizedClientLink>
  )
}
