import { useEffect, useId, useState, type MouseEvent } from "react"
import McpAppLogo from "../components/apps/mcp-app-logo"
import { SidebarAppsSkeleton } from "../components/apps/skeletons"
import { ChevronRight, Plus } from "../components/icons"
import { navigateAdmin } from "../lib/active-store"
import { sdk } from "../lib/client"
import {
  getMcpApp,
  MCP_CHANGED_EVENT,
  toConnectedApps,
  type ConnectedMcpApp,
  type McpGrantLike,
} from "../lib/mcp-apps"

const APPS_OPEN_KEY = "myshop_sidebar_apps_open"
const LOCATION_EVENT = "myshop:location-change"

const MCP_APPS_HREF = "/app/apps/mcp"
const MCP_CONNECT_HREF = "/app/apps/mcp?connect=1"

function isAppsRoute(pathname: string): boolean {
  return pathname.startsWith("/app/apps")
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
  const listId = useId()
  const [pathname, setPathname] = useState(() =>
    typeof window !== "undefined" ? window.location.pathname : ""
  )
  const [open, setOpen] = useState(() =>
    typeof window !== "undefined" ? readInitialOpen(window.location.pathname) : false
  )
  const [connectedApps, setConnectedApps] = useState<ConnectedMcpApp[]>([])
  const [loading, setLoading] = useState(false)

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

  // The list lives only while the section is open: no shared cache, so a
  // revoked or expired grant can never linger in the sidebar.
  useEffect(() => {
    if (!open) {
      setConnectedApps([])
      setLoading(false)
      return
    }
    let active = true
    let latestRequest = 0
    setLoading(true)

    const load = () => {
      const requestId = ++latestRequest
      sdk.client
        .fetch<{ grants: McpGrantLike[] }>("/admin/mystore/mcp/grants")
        .then((data) => {
          if (!active || requestId !== latestRequest) return
          setConnectedApps(toConnectedApps(data.grants ?? []))
        })
        .catch(() => {
          if (!active || requestId !== latestRequest) return
          setConnectedApps([])
        })
        .finally(() => {
          if (active && requestId === latestRequest) setLoading(false)
        })
    }

    load()
    window.addEventListener(MCP_CHANGED_EVENT, load)
    return () => {
      active = false
      window.removeEventListener(MCP_CHANGED_EVENT, load)
    }
  }, [open, pathname])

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

  return (
    <div className="myshop-sidebar-apps" data-open={open ? "true" : "false"}>
      <button
        type="button"
        className="myshop-sidebar-apps__toggle"
        onClick={toggleOpen}
        aria-expanded={open}
        aria-controls={listId}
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
        <ul id={listId} className="myshop-sidebar-apps__list">
          {loading && connectedApps.length === 0 ? (
            <li aria-hidden="true">
              <SidebarAppsSkeleton />
            </li>
          ) : (
            connectedApps.map((app) => {
              const definition = getMcpApp(app.appId)
              return (
                <li key={app.grantId}>
                  <a
                    href={MCP_APPS_HREF}
                    className="myshop-sidebar-apps__item"
                    onClick={handleLinkClick(MCP_APPS_HREF)}
                  >
                    <McpAppLogo
                      appId={app.appId}
                      size={16}
                      className="myshop-sidebar-apps__logo"
                    />
                    <span className="myshop-sidebar-apps__name">
                      {definition.name}
                    </span>
                    <span className="myshop-sidebar-apps__sr">Ligado</span>
                    <span
                      aria-hidden="true"
                      className="myshop-sidebar-apps__dot"
                    />
                  </a>
                </li>
              )
            })
          )}

          <li>
            <a
              href={MCP_CONNECT_HREF}
              className="myshop-sidebar-apps__item myshop-sidebar-apps__item--add"
              onClick={handleLinkClick(MCP_CONNECT_HREF)}
            >
              <Plus
                className="myshop-sidebar-apps__icon"
                width={16}
                height={16}
                strokeWidth={2}
              />
              <span>Ligar aplicativo</span>
            </a>
          </li>
        </ul>
      )}
    </div>
  )
}
