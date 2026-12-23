/**
 * MyShop shell extras for Medusa's built-in layout, which has no widget zone
 * for the rail, the auth screens or a floating toolbar. Mounted once from the
 * admin entry (see medusa-config.ts). Each extra renders into its own
 * container, so React-owned Medusa DOM is never changed (the only touch is a
 * `title` attribute on collapsed-rail links, for the native tooltip).
 */
import type { ReactNode } from "react"
import { createRoot, type Root } from "react-dom/client"
import { AuthBrand, AuthFooter } from "./auth-chrome"
import { LoginChrome } from "./login-chrome"
import { QuickBar } from "./quick-bar"
import { SidebarAppsSection } from "./sidebar-apps-section"
import { SidebarBrand } from "./sidebar-brand"
import { SidebarPlanCard } from "./sidebar-plan-card"

const roots = new Map<string, Root>()
let lastPathname = ""

/** Render `node` into a container with `id`, created under `parent` if missing. */
function ensure(
  id: string,
  parent: Element | null,
  node: ReactNode,
  where: "prepend" | "append" = "append"
) {
  const existing = document.getElementById(id)
  if (existing && parent?.contains(existing)) return
  if (existing) {
    roots.get(id)?.unmount()
    roots.delete(id)
    existing.remove()
  }
  if (!parent) return
  const host = document.createElement("div")
  host.id = id
  if (where === "prepend") parent.prepend(host)
  else parent.append(host)
  const root = createRoot(host)
  roots.set(id, root)
  root.render(node)
}

function unmount(id: string) {
  const el = document.getElementById(id)
  if (!el) return
  roots.get(id)?.unmount()
  roots.delete(id)
  el.remove()
}

const POST_LOGIN_KEY = "myshop:post-login"

/** After a successful login the SPA lands on /app; open the store chooser first. */
function routePostLogin(pathname: string): boolean {
  try {
    if (pathname.startsWith("/app/login")) {
      window.sessionStorage.setItem(POST_LOGIN_KEY, "1")
      return false
    }
    const atDashboardRoot = pathname === "/app" || pathname === "/app/"
    if (atDashboardRoot && window.sessionStorage.getItem(POST_LOGIN_KEY) === "1") {
      window.sessionStorage.removeItem(POST_LOGIN_KEY)
      window.history.replaceState({}, "", "/app/selecionar-loja")
      window.dispatchEvent(new PopStateEvent("popstate"))
      return true
    }
  } catch {
    // Session storage unavailable: skip the post-login shortcut.
  }
  return false
}

function sync() {
  const { pathname } = window.location
  if (routePostLogin(pathname)) return
  if (pathname !== lastPathname) {
    lastPathname = pathname
    window.dispatchEvent(new CustomEvent("myshop:location-change"))
  }
  const inSettings = pathname.startsWith("/app/settings")

  // 1. Rail footer: store chip + account menu in both rails (replaces Medusa's
  //    user dropdown); the plan block only in the main rail. Each rail gets its
  //    own container id so switching rails remounts with the right variant.
  const footer = document.querySelector<HTMLElement>("#medusa aside > div > div.sticky.bottom-0")
  const footerId = inSettings ? "myshop-sidebar-account" : "myshop-sidebar-plan"
  unmount(inSettings ? "myshop-sidebar-plan" : "myshop-sidebar-account")
  if (footer) {
    ensure(footerId, footer, <SidebarPlanCard showPlan={!inSettings} />, "prepend")
  } else {
    unmount(footerId)
  }

  // 1b. MyShop logo above Medusa's search field in the rail and mobile drawer
  const sidebarNav = document.querySelector<HTMLElement>("#medusa aside nav > div")
  if (sidebarNav) ensure("myshop-sidebar-brand", sidebarNav, <SidebarBrand />, "prepend")
  else unmount("myshop-sidebar-brand")
  const drawerNav = document.querySelector<HTMLElement>('[role="dialog"] aside nav > div')
  if (drawerNav) {
    ensure("myshop-sidebar-brand-drawer", drawerNav, <SidebarBrand />, "prepend")
  } else {
    unmount("myshop-sidebar-brand-drawer")
  }

  // 1c. Collapsible "Apps >" section below the main nav links (not in settings)
  const sidebarAppsParent = inSettings
    ? null
    : document.querySelector<HTMLElement>("#medusa aside nav > div")
  if (sidebarAppsParent) {
    ensure("myshop-sidebar-apps", sidebarAppsParent, <SidebarAppsSection />, "append")
  } else {
    unmount("myshop-sidebar-apps")
  }
  const drawerAppsParent = inSettings
    ? null
    : document.querySelector<HTMLElement>('[role="dialog"] aside nav > div')
  if (drawerAppsParent) {
    ensure("myshop-sidebar-apps-drawer", drawerAppsParent, <SidebarAppsSection />, "append")
  } else {
    unmount("myshop-sidebar-apps-drawer")
  }

  // 2. Auth screens: the login page gets the MyShop login chrome (wordmark +
  //    help/legal footer); invite and reset-password keep the admin chrome.
  const authStage = document.querySelector("#medusa div.min-h-dvh.w-dvw")
  const onLogin = pathname.startsWith("/app/login")
  if (authStage && onLogin) {
    ensure("myshop-login-chrome", authStage, <LoginChrome />)
  } else {
    unmount("myshop-login-chrome")
  }
  if (authStage && !onLogin) {
    ensure("myshop-auth-brand", authStage, <AuthBrand />, "prepend")
    ensure("myshop-auth-footer", authStage, <AuthFooter />)
  } else {
    unmount("myshop-auth-brand")
    unmount("myshop-auth-footer")
  }

  // 3. Floating quick bar inside the app shell
  const shell = document.querySelector("#medusa aside")
  if (shell && !authStage) ensure("myshop-quick-bar", document.body, <QuickBar />)
  else unmount("myshop-quick-bar")

  // 4. Collapsed rail: native tooltips with each link's label
  document
    .querySelectorAll<HTMLAnchorElement>("#medusa aside nav a[href]:not([title])")
    .forEach((a) => {
      const label = a.textContent?.trim()
      if (label) a.title = label
    })
}

if (typeof window !== "undefined") {
  let scheduled = false
  const schedule = () => {
    if (scheduled) return
    scheduled = true
    requestAnimationFrame(() => {
      scheduled = false
      sync()
    })
  }
  const observer = new MutationObserver(schedule)
  const start = () => {
    sync()
    observer.observe(document.body, { childList: true, subtree: true })
    window.addEventListener("popstate", schedule)
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true })
  } else {
    start()
  }
}
