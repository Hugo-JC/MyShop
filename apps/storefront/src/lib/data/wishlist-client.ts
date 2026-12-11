"use client"

import { useEffect, useState } from "react"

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

let inflightSync: Promise<string[]> | null = null
let hasCompletedInitialSync = false

export function readFavoriteIds(): string[] {
  if (typeof window === "undefined") return []
  try {
    const raw =
      window.localStorage.getItem(FAVORITES_STORAGE_KEY) ||
      window.localStorage.getItem(LEGACY_FAVORITES_STORAGE_KEY)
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

export function writeFavoriteIds(ids: string[], emit = true): string[] {
  const deduped = Array.from(
    new Set(ids.filter((id): id is string => typeof id === "string" && id.length > 0))
  )
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(deduped))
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
  if (!force && hasCompletedInitialSync) {
    return readFavoriteIds()
  }
  if (inflightSync) {
    return inflightSync
  }

  inflightSync = (async () => {
    const localIds = readFavoriteIds()
    try {
      const res = await fetch("/api/mystore/wishlist", {
        method: "GET",
        credentials: "include",
        cache: "no-store",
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
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ product_id: productId }),
            })
          )
        )
        const merged = writeFavoriteIds([...serverIds, ...missingOnServer])
        hasCompletedInitialSync = true
        return merged
      }

      hasCompletedInitialSync = true
      if (serverIds.length > 0) {
        return writeFavoriteIds(serverIds)
      }
      return localIds
    } catch {
      return localIds
    } finally {
      inflightSync = null
    }
  })()

  return inflightSync
}

export async function toggleWishlistFavorite(
  productId: string
): Promise<{ active: boolean; ids: string[] }> {
  const current = readFavoriteIds()
  const exists = current.includes(productId)
  const nextActive = !exists
  const optimisticIds = exists
    ? current.filter((id) => id !== productId)
    : [...current, productId]

  writeFavoriteIds(optimisticIds)

  try {
    const res = await fetch(
      nextActive
        ? "/api/mystore/wishlist/items"
        : `/api/mystore/wishlist/items/${encodeURIComponent(productId)}`,
      {
        method: nextActive ? "POST" : "DELETE",
        credentials: "include",
        ...(nextActive
          ? {
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ product_id: productId }),
            }
          : {}),
      }
    )

    if (res.ok) {
      const data = (await res.json()) as WishlistPayloadResponse
      if (Array.isArray(data?.wishlist?.product_ids)) {
        const synced = writeFavoriteIds(data.wishlist.product_ids)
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
