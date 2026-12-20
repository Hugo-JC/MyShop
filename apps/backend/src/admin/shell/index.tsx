/**
 * MyShop shell extras for Medusa's built-in chrome, which has no widget zones.
 * Mounted once from the admin entry (see medusa-config.ts). Each extra renders
 * into its own container, so React-owned Medusa DOM is never changed.
 */
import { createRoot, type Root } from "react-dom/client"
import { SidebarPlanCard } from "./sidebar-plan-card"
import { LoginChrome } from "./login-chrome"

const CONTAINER_ID = "myshop-sidebar-plan"
const LOGIN_CHROME_ID = "myshop-login-chrome"
let root: Root | null = null
let loginRoot: Root | null = null

function mountSidebarPlanCard() {
  const footer = document.querySelector<HTMLElement>(
    "#medusa aside > div > div.sticky.bottom-0"
  )
  if (!footer || document.getElementById(CONTAINER_ID)) return

  const host = document.createElement("div")
  host.id = CONTAINER_ID
  footer.prepend(host)
  root?.unmount()
  root = createRoot(host)
  root.render(<SidebarPlanCard />)
}

function syncLoginChrome() {
  const isAuthPage = Boolean(document.querySelector("#medusa div.min-h-dvh.w-dvw"))
  const existing = document.getElementById(LOGIN_CHROME_ID)

  if (!isAuthPage) {
    if (existing) {
      loginRoot?.unmount()
      loginRoot = null
      existing.remove()
    }
    return
  }

  if (loginRoot && existing) return

  const host = existing ?? document.createElement("div")
  host.id = LOGIN_CHROME_ID
  if (!existing) {
    document.body.appendChild(host)
  }
  loginRoot = createRoot(host)
  loginRoot.render(<LoginChrome />)
}

function sync() {
  mountSidebarPlanCard()
  syncLoginChrome()
}

if (typeof window !== "undefined") {
  const observer = new MutationObserver(sync)
  const start = () => {
    sync()
    observer.observe(document.body, { childList: true, subtree: true })
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true })
  } else {
    start()
  }
}
