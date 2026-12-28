import { useQueryClient } from "@tanstack/react-query"
import { useEffect, useRef } from "react"

const SUPPORTED_EVENTS = [
  "product.created",
  "product.updated",
  "product.deleted",
  "inventory.updated",
  "order.placed",
  "order.updated",
  "theme.published",
  "price_list.updated",
] as const

type StoreEventPayload = {
  id?: string
  storeId?: string
  type?: string
}

export function useStoreEvents(storeId?: string | null): void {
  const queryClient = useQueryClient()
  const seenIdsRef = useRef<Set<string>>(new Set())

  useEffect(() => {
    const cleanStoreId = storeId?.trim()
    if (!cleanStoreId || typeof window === "undefined" || !("EventSource" in window)) {
      return
    }

    const url = `/admin/mystore/events?store_id=${encodeURIComponent(cleanStoreId)}`
    const source = new EventSource(url, { withCredentials: true })

    const handleEvent = (raw: MessageEvent<string>) => {
      let payload: StoreEventPayload = {}
      try {
        payload = JSON.parse(raw.data || "{}") as StoreEventPayload
      } catch {
        return
      }
      if (payload.id) {
        if (seenIdsRef.current.has(payload.id)) {
          return
        }
        seenIdsRef.current.add(payload.id)
        if (seenIdsRef.current.size > 200) {
          seenIdsRef.current.clear()
          seenIdsRef.current.add(payload.id)
        }
      }

      if (payload.type?.startsWith("product.") || payload.type === "price_list.updated") {
        void queryClient.invalidateQueries({ queryKey: ["mystore-admin-overview"] })
        void queryClient.invalidateQueries({ queryKey: ["mystore-admin-analytics"] })
        void queryClient.invalidateQueries({ queryKey: ["polaris-inventory", cleanStoreId] })
      } else if (payload.type === "inventory.updated") {
        void queryClient.invalidateQueries({ queryKey: ["polaris-inventory", cleanStoreId] })
        void queryClient.invalidateQueries({ queryKey: ["mystore-admin-overview"] })
      } else if (payload.type?.startsWith("order.")) {
        void queryClient.invalidateQueries({ queryKey: ["mystore-admin-overview"] })
        void queryClient.invalidateQueries({ queryKey: ["mystore-admin-analytics"] })
      } else if (payload.type === "theme.published") {
        void queryClient.invalidateQueries({ queryKey: ["mystore-stores"] })
        void queryClient.invalidateQueries({ queryKey: ["mystore-admin-overview"] })
      }
    }

    for (const eventName of SUPPORTED_EVENTS) {
      source.addEventListener(eventName, handleEvent as EventListener)
    }

    return () => {
      for (const eventName of SUPPORTED_EVENTS) {
        source.removeEventListener(eventName, handleEvent as EventListener)
      }
      source.close()
    }
  }, [storeId, queryClient])
}
