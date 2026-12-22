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

export function setActiveStoreId(id: string) {
  try {
    window.localStorage.setItem(ACTIVE_STORE_KEY, id)
  } catch {
    // Storage can be unavailable in private mode; event still updates live views.
  }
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
