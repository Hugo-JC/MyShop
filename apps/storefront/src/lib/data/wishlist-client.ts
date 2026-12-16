"use client"

import { useEffect, useState } from "react"
import { normalizeTenantSlug, resolveTenantSlug } from "@lib/tenant"

export const FAVORITES_STORAGE_KEY = "mystore_favorites_v1"
export const LEGACY_FAVORITES_STORAGE_KEY = "myshop_favorites_v1"
export const FAVORITES_UPDATED_EVENT = "mystore:favorites-updated"

type WishlistPayloadResponse = {
  wishlist?: {
    wishlist_id: string | null
    owner_type: "customer" | "guest" | "none"
    product_ids: string[]
    count: number
  }
}

const inflightSync = new Map<string, Promise<string[]>>()
const completedInitialSync = new Set<string>()

function getCurrentTenantSlug(): string {
  if (typeof window === "undefined") return resolveTenantSlug([])
  const segments = window.location.pathname.split("/").filter(Boolean)
  const candidate = normalizeTenantSlug(segments[0])
  if (candidate && segments[1] && /^[a-z]{2}$/i.test(segments[1])) {
    return candidate
  }
  return resolveTenantSlug([segments[0]])
}

function getFavoritesStorageKey(tenantSlug: string): string {
  return `${FAVORITES_STORAGE_KEY}_${tenantSlug}`
}

function getTenantHeaders(tenantSlug = getCurrentTenantSlug()): Record<string, string> {
  return { "x-mystore-tenant": tenantSlug }
}

export function readFavoriteIds(
  tenantSlug = getCurrentTenantSlug()
): string[] {
  if (typeof window === "undefined") return []
  try {
    const raw = window.localStorage.getItem(
      getFavoritesStorageKey(tenantSlug)
    )
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed)
      ? Array.from(
          new Set(
            parsed.filter((id): id is string => typeof id === "string" && id.length > 0)
          )
        )
      : []
  } catch {
    return []
  }
}

export function writeFavoriteIds(
  ids: string[],
  emit = true,
  tenantSlug = getCurrentTenantSlug()
): string[] {
  const deduped = Array.from(
    new Set(ids.filter((id): id is string => typeof id === "string" && id.length > 0))
  )
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        getFavoritesStorageKey(tenantSlug),
        JSON.stringify(deduped)
      )
    } catch {
      // Ignore quota/private-browsing errors
    }
    if (emit) {
      window.dispatchEvent(
        new CustomEvent(FAVORITES_UPDATED_EVENT, { detail: { ids: deduped } })
      )
    }
  }
  return deduped
}

export async function syncWishlistFromServer(force = false): Promise<string[]> {
  if (typeof window === "undefined") return []
  const tenantSlug = getCurrentTenantSlug()
  if (!force && completedInitialSync.has(tenantSlug)) {
    return readFavoriteIds(tenantSlug)
  }
  const existingSync = inflightSync.get(tenantSlug)
  if (existingSync) {
    return existingSync
  }

  const syncPromise = (async () => {
    const localIds = readFavoriteIds(tenantSlug)
    try {
      const res = await fetch("/api/mystore/wishlist", {
        method: "GET",
        credentials: "include",
        cache: "no-store",
        headers: getTenantHeaders(tenantSlug),
      })
      if (!res.ok) {
        return localIds
      }
      const data = (await res.json()) as WishlistPayloadResponse
      const serverIds = Array.isArray(data?.wishlist?.product_ids)
        ? data.wishlist.product_ids
        : []

      const missingOnServer = localIds.filter((id) => !serverIds.includes(id))
      if (missingOnServer.length > 0) {
        await Promise.allSettled(
          missingOnServer.map((productId) =>
            fetch("/api/mystore/wishlist/items", {
              method: "POST",
              credentials: "include",
              headers: {
                ...getTenantHeaders(tenantSlug),
                "Content-Type": "application/json",
              },
              body: JSON.stringify({ product_id: productId }),
            })
          )
        )
        const merged = writeFavoriteIds(
          [...serverIds, ...missingOnServer],
          true,
          tenantSlug
        )
        completedInitialSync.add(tenantSlug)
        return merged
      }

      completedInitialSync.add(tenantSlug)
      if (serverIds.length > 0) {
        return writeFavoriteIds(serverIds, true, tenantSlug)
      }
      return localIds
    } catch {
      return localIds
    } finally {
      inflightSync.delete(tenantSlug)
    }
  })()
  inflightSync.set(tenantSlug, syncPromise)

  return syncPromise
}

export async function toggleWishlistFavorite(
  productId: string
): Promise<{ active: boolean; ids: string[] }> {
  const tenantSlug = getCurrentTenantSlug()
  const current = readFavoriteIds(tenantSlug)
  const exists = current.includes(productId)
  const nextActive = !exists
  const optimisticIds = exists
    ? current.filter((id) => id !== productId)
    : [...current, productId]

  writeFavoriteIds(optimisticIds, true, tenantSlug)

  try {
    const res = await fetch(
      nextActive
        ? "/api/mystore/wishlist/items"
        : `/api/mystore/wishlist/items/${encodeURIComponent(productId)}`,
      {
        method: nextActive ? "POST" : "DELETE",
        credentials: "include",
        headers: {
          ...getTenantHeaders(tenantSlug),
          ...(nextActive ? { "Content-Type": "application/json" } : {}),
        },
        ...(nextActive
          ? {
              body: JSON.stringify({ product_id: productId }),
            }
          : {}),
      }
    )

    if (res.ok) {
      const data = (await res.json()) as WishlistPayloadResponse
      if (Array.isArray(data?.wishlist?.product_ids)) {
        const synced = writeFavoriteIds(
          data.wishlist.product_ids,
          true,
          tenantSlug
        )
        return { active: nextActive, ids: synced }
      }
    }
  } catch {
    // Offline fallback already persisted in localStorage
  }

  return { active: nextActive, ids: optimisticIds }
}

export function useWishlistIds(): {
  favoriteIds: string[]
  hydrated: boolean
} {
  const [favoriteIds, setFavoriteIds] = useState<string[]>([])
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    const syncLocal = () => {
      setFavoriteIds(readFavoriteIds())
      setHydrated(true)
    }

    syncLocal()
    void syncWishlistFromServer()

    window.addEventListener(FAVORITES_UPDATED_EVENT, syncLocal)
    window.addEventListener("storage", syncLocal)
    return () => {
      window.removeEventListener(FAVORITES_UPDATED_EVENT, syncLocal)
      window.removeEventListener("storage", syncLocal)
    }
  }, [])

  return { favoriteIds, hydrated }
}
