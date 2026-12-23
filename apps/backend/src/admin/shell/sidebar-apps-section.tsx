import { useEffect, useState, type MouseEvent } from "react"
import McpAppLogo from "../components/apps/mcp-app-logo"
import { SidebarAppsSkeleton } from "../components/apps/skeletons"
import {
  ChevronRight,
  Plug,
  PlusCircle,
  ShieldCheck,
} from "../components/icons"
import { navigateAdmin } from "../lib/active-store"
import { sdk } from "../lib/client"
import {
  getMcpApp,
  toConnectedApps,
  type ConnectedMcpApp,
  type McpGrantLike,
} from "../lib/mcp-apps"

const APPS_OPEN_KEY = "myshop_sidebar_apps_open"
const LOCATION_EVENT = "myshop:location-change"

const MCP_APPS_HREF = "/app/apps/mcp"
const MCP_CONNECT_HREF = "/app/apps/mcp?connect=1"
const MCP_AUTH_HREF = "/app/settings/mcp-authorizations"

const GRANTS_TTL_MS = 20_000
let grantsCache: { at: number; apps: ConnectedMcpApp[] } | null = null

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
  const [search, setSearch] = useState(() =>
    typeof window !== "undefined" ? window.location.search : ""
  )
  const [open, setOpen] = useState(() =>
    typeof window !== "undefined" ? readInitialOpen(window.location.pathname) : false
  )
  const [connectedApps, setConnectedApps] = useState<ConnectedMcpApp[]>(
    () => grantsCache?.apps ?? []
  )
  const [grantsLoading, setGrantsLoading] = useState(false)

  useEffect(() => {
    const syncLocation = () => {
      const next = window.location.pathname
      setPathname(next)
      setSearch(window.location.search)
      if (isAppsRoute(next)) setOpen(true)
    }
    window.addEventListener("popstate", syncLocation)
    window.addEventListener(LOCATION_EVENT, syncLocation)
    return () => {
      window.removeEventListener("popstate", syncLocation)
      window.removeEventListener(LOCATION_EVENT, syncLocation)
    }
  }, [])

  useEffect(() => {
    if (!open) return
    if (grantsCache && Date.now() - grantsCache.at < GRANTS_TTL_MS) {
      setConnectedApps(grantsCache.apps)
      return
    }
    let cancelled = false
    setGrantsLoading(true)
    sdk.client
      .fetch<{ grants: McpGrantLike[] }>("/admin/mystore/mcp/grants")
      .then((data) => {
        if (cancelled) return
        const apps = toConnectedApps(data.grants ?? [])
        grantsCache = { at: Date.now(), apps }
        setConnectedApps(apps)
      })
      .catch(() => {
        // Sidebar stays usable with the fixed navigation entries.
      })
      .finally(() => {
        if (!cancelled) setGrantsLoading(false)
      })
    return () => {
      cancelled = true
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
    setSearch(window.location.search)
  }

  const appsActive = pathname.startsWith(MCP_APPS_HREF) && !search.includes("connect=1")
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
        <span className="myshop-sidebar-apps__toggle-label">
          Apps
          {connectedApps.length > 0 && (
            <span className="myshop-sidebar-apps__count">{connectedApps.length}</span>
          )}
        </span>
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
              href={MCP_APPS_HREF}
              className={`myshop-sidebar-apps__item${appsActive ? " is-active" : ""}`}
              aria-current={appsActive ? "page" : undefined}
              onClick={handleLinkClick(MCP_APPS_HREF)}
            >
              <Plug
                className="myshop-sidebar-apps__icon"
                width={16}
                height={16}
                strokeWidth={1.75}
              />
              <span>Aplicativos</span>
            </a>
          </li>

          {grantsLoading && connectedApps.length === 0 ? (
            <li aria-hidden="true">
              <SidebarAppsSkeleton />
            </li>
          ) : (
            connectedApps.map((app) => {
              const definition = getMcpApp(app.appId)
              const href = `${MCP_CONNECT_HREF}&app=${app.appId}`
              return (
                <li key={app.grantId}>
                  <a
                    href={href}
                    className="myshop-sidebar-apps__item"
                    onClick={handleLinkClick(href)}
                  >
                    <span className="myshop-sidebar-apps__tile" aria-hidden="true">
                      <McpAppLogo appId={app.appId} size={14} />
                    </span>
                    <span className="myshop-sidebar-apps__name">{definition.name}</span>
                    <span
                      className="myshop-sidebar-apps__dot"
                      aria-label="Ligado"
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
              <PlusCircle
                className="myshop-sidebar-apps__icon"
                width={16}
                height={16}
                strokeWidth={1.75}
              />
              <span>Adicionar</span>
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
        </ul>
      )}
    </div>
  )
}
