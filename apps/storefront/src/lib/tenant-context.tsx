"use client"

import { createContext, useContext } from "react"
import type { ReactNode } from "react"
import { DEFAULT_TENANT_SLUG } from "@lib/tenant"

const TenantContext = createContext(DEFAULT_TENANT_SLUG)

export function TenantProvider({
  tenantSlug,
  children,
}: {
  tenantSlug: string
  children: React.ReactNode
}) {
  return (
    <TenantContext.Provider value={tenantSlug}>
      {/* Next and Medusa resolve different React type copies in this workspace. */}
      {children as ReactNode}
    </TenantContext.Provider>
  )
}

export function useTenantSlug(): string {
  return useContext(TenantContext)
}
