/**
 * MyShop shell extras for Medusa's built-in sidebar, which has no widget zone.
 * Mounted once from the admin entry (see medusa-config.ts). Each extra renders
 * into its own container, so React-owned Medusa DOM is never changed.
 */
import { createRoot, type Root } from "react-dom/client"
import { SidebarPlanCard } from "./sidebar-plan-card"

const CONTAINER_ID = "myshop-sidebar-plan"
let root: Root | null = null

function mount() {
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

if (typeof window !== "undefined") {
  const observer = new MutationObserver(() => mount())
  const start = () => {
    mount()
    observer.observe(document.body, { childList: true, subtree: true })
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true })
  } else {
    start()
  }
}
