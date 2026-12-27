import { sdk } from "./client"

const ACTIVE_STORE_KEY = "myshop_active_store_id"
const ACTIVE_STORE_EVENT = "myshop:active-store-change"

/** Store picked on the post-login store chooser, kept across reloads. */
export function readActiveStoreId(): string {
  try {
    return window.localStorage.getItem(ACTIVE_STORE_KEY) ?? ""
  } catch {
    return ""
  }
}

let lastPersisted = ""
let pending: Promise<void> | null = null

/**
 * Tells the backend which store this admin is working on. Core Medusa pages
 * (Produtos, Encomendas…) are scoped to it on the server, which re-checks
 * that the store belongs to the signed-in account.
 */
export function persistActiveStore(id: string): Promise<void> {
  if (!id || id === lastPersisted) return pending ?? Promise.resolve()
  pending = sdk.client
    .fetch("/admin/mystore/active-store", {
      method: "POST",
      body: { store_id: id },
    })
    .then(() => {
      lastPersisted = id
    })
    .catch(() => {
      // Network hiccup: the next store switch or page load retries.
    })
    .finally(() => {
      pending = null
    })
  return pending
}

/** Re-sends the stored choice once per page load (e.g. after a new login). */
export function syncActiveStoreWithServer(): Promise<void> {
  const id = readActiveStoreId()
  return id ? persistActiveStore(id) : Promise.resolve()
}

const CORE_SCOPED_PATHS =
  /^\/app\/(products|orders|draft-orders|sales-channels|customers|customer-groups|inventory|reservations|returns|claims|exchanges|settings\/store)(\/|$)/

export function setActiveStoreId(id: string) {
  const previous = readActiveStoreId()
  try {
    window.localStorage.setItem(ACTIVE_STORE_KEY, id)
  } catch {
    // Storage can be unavailable in private mode; event still updates live views.
  }
  void persistActiveStore(id).then(() => {
    // Core Medusa pages cache their lists; reload them so the new store's
    // products/orders replace the previous store's right away.
    if (previous && previous !== id && CORE_SCOPED_PATHS.test(window.location.pathname)) {
      window.location.reload()
    }
  })
  try {
    window.dispatchEvent(
      new CustomEvent(ACTIVE_STORE_EVENT, { detail: { storeId: id } })
    )
  } catch {
    // Non-browser environment safeguard
  }
}

export function subscribeActiveStoreChange(
  listener: (storeId: string) => void
): () => void {
  const handleCustom = (event: Event) => {
    const detail = (event as CustomEvent<{ storeId?: string }>).detail
    listener(typeof detail?.storeId === "string" ? detail.storeId : readActiveStoreId())
  }
  const handleStorage = (event: StorageEvent) => {
    if (event.key === ACTIVE_STORE_KEY) {
      listener(event.newValue ?? "")
    }
  }
  window.addEventListener(ACTIVE_STORE_EVENT, handleCustom)
  window.addEventListener("storage", handleStorage)
  return () => {
    window.removeEventListener(ACTIVE_STORE_EVENT, handleCustom)
    window.removeEventListener("storage", handleStorage)
  }
}

/** Navigate inside the admin SPA without a full reload. */
export function navigateAdmin(href: string) {
  window.history.pushState({}, "", href)
  window.dispatchEvent(new PopStateEvent("popstate"))
}

export function initialsFromName(value: string): string {
  const words = value.trim().split(/\s+/).filter(Boolean)
  if (!words.length) return "ML"
  const letters =
    words.length > 1 ? words[0][0] + words[1][0] : words[0].slice(0, 2)
  return letters.toUpperCase()
}
