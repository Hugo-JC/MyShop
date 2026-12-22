import { useEffect, useState, type MouseEvent } from "react"
import {
  ChevronRight,
  Link2,
  PlusCircle,
  ShieldCheck,
} from "../components/icons"
import { navigateAdmin } from "../lib/active-store"

const APPS_OPEN_KEY = "myshop_sidebar_apps_open"
const LOCATION_EVENT = "myshop:location-change"

const MCP_CONNECT_HREF = "/app/apps/mcp"
const MCP_AUTH_HREF = "/app/settings/mcp-authorizations"

function isAppsRoute(pathname: string): boolean {
  return (
    pathname.startsWith("/app/apps") ||
    pathname.startsWith("/app/settings/mcp-authorizations")
  )
}

function readInitialOpen(pathname: string): boolean {
  if (isAppsRoute(pathname)) return true
  try {
    return window.localStorage.getItem(APPS_OPEN_KEY) === "1"
  } catch {
    return false
  }
}

export const SidebarAppsSection = () => {
  const [pathname, setPathname] = useState(() =>
    typeof window !== "undefined" ? window.location.pathname : ""
  )
  const [open, setOpen] = useState(() =>
    typeof window !== "undefined" ? readInitialOpen(window.location.pathname) : false
  )

  useEffect(() => {
    const syncLocation = () => {
      const next = window.location.pathname
      setPathname(next)
      if (isAppsRoute(next)) setOpen(true)
    }
    window.addEventListener("popstate", syncLocation)
    window.addEventListener(LOCATION_EVENT, syncLocation)
    return () => {
      window.removeEventListener("popstate", syncLocation)
      window.removeEventListener(LOCATION_EVENT, syncLocation)
    }
  }, [])

  const toggleOpen = () => {
    setOpen((prev) => {
      const next = !prev
      try {
        window.localStorage.setItem(APPS_OPEN_KEY, next ? "1" : "0")
      } catch {
        // Ignore storage restrictions.
      }
      return next
    })
  }

  const handleLinkClick = (href: string) => (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
      return
    }
    event.preventDefault()
    navigateAdmin(href)
    setPathname(window.location.pathname)
  }

  const connectActive = pathname.startsWith(MCP_CONNECT_HREF)
  const authActive = pathname.startsWith(MCP_AUTH_HREF)

  return (
    <div className="myshop-sidebar-apps" data-open={open ? "true" : "false"}>
      <button
        type="button"
        className="myshop-sidebar-apps__toggle"
        onClick={toggleOpen}
        aria-expanded={open}
        aria-controls="myshop-sidebar-apps-list"
      >
        <span>Apps</span>
        <ChevronRight
          className="myshop-sidebar-apps__chevron"
          width={14}
          height={14}
          strokeWidth={2}
        />
      </button>

      {open && (
        <ul id="myshop-sidebar-apps-list" className="myshop-sidebar-apps__list">
          <li>
            <a
              href={MCP_CONNECT_HREF}
              className={`myshop-sidebar-apps__item${connectActive ? " is-active" : ""}`}
              aria-current={connectActive ? "page" : undefined}
              onClick={handleLinkClick(MCP_CONNECT_HREF)}
            >
              <Link2
                className="myshop-sidebar-apps__icon"
                width={16}
                height={16}
                strokeWidth={1.75}
              />
              <span>Conectar MCP</span>
            </a>
          </li>
          <li>
            <a
              href={MCP_AUTH_HREF}
              className={`myshop-sidebar-apps__item${authActive ? " is-active" : ""}`}
              aria-current={authActive ? "page" : undefined}
              onClick={handleLinkClick(MCP_AUTH_HREF)}
            >
              <ShieldCheck
                className="myshop-sidebar-apps__icon"
                width={16}
                height={16}
                strokeWidth={1.75}
              />
              <span>Autorizações MCP</span>
            </a>
          </li>
          <li>
            <a
              href={MCP_CONNECT_HREF}
              className="myshop-sidebar-apps__item myshop-sidebar-apps__item--add"
              onClick={handleLinkClick(MCP_CONNECT_HREF)}
            >
              <PlusCircle
                className="myshop-sidebar-apps__icon"
                width={16}
                height={16}
                strokeWidth={1.75}
              />
              <span>Adicionar</span>
            </a>
          </li>
        </ul>
      )}
    </div>
  )
}
