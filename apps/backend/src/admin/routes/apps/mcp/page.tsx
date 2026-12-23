import { toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useMemo, useState } from "react"
import { useSearchParams } from "react-router-dom"
import AppsView from "../../../components/apps/apps-view"
import ConnectMcpSheet from "../../../components/apps/connect-mcp-sheet"
import { AppsViewSkeleton } from "../../../components/apps/skeletons"
import { navigateAdmin } from "../../../lib/active-store"
import { sdk } from "../../../lib/client"
import {
  isMcpAppId,
  toConnectedApps,
  type McpAppId,
  type McpGrantLike,
  type McpServerStatus,
} from "../../../lib/mcp-apps"

const MCP_AUTH_ROUTE = "/app/settings/mcp-authorizations"

type StoreAuthRow = {
  id: string
  name: string
  slug: string
  authorization: {
    enabled: boolean
    access_mode: "full" | "read_only" | "disabled"
  }
}

type StoresResponse = {
  mcp_url: string
  oauth_issuer: string
  stores: StoreAuthRow[]
}

const ConnectMcpPage = () => {
  const queryClient = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()
  const [sheetOpen, setSheetOpen] = useState(false)
  const [sheetAppId, setSheetAppId] = useState<McpAppId | null>(null)

  useEffect(() => {
    if (searchParams.get("connect") !== "1") return
    const requested = searchParams.get("app")
    setSheetAppId(isMcpAppId(requested) ? requested : null)
    setSheetOpen(true)
  }, [searchParams])

  const storesQuery = useQuery({
    queryKey: ["mcp", "stores"],
    queryFn: () => sdk.client.fetch<StoresResponse>("/admin/mystore/mcp/stores"),
    retry: 1,
  })

  const statusQuery = useQuery({
    queryKey: ["mcp", "status"],
    queryFn: () => sdk.client.fetch<McpServerStatus>("/admin/mystore/mcp/status"),
    retry: 1,
  })

  const grantsQuery = useQuery({
    queryKey: ["mcp", "grants"],
    queryFn: () =>
      sdk.client.fetch<{ grants: McpGrantLike[] }>("/admin/mystore/mcp/grants"),
    retry: 1,
  })

  const revokeMutation = useMutation({
    mutationFn: (grantId: string) =>
      sdk.client.fetch(`/admin/mystore/mcp/grants/${grantId}/revoke`, {
        method: "POST",
        body: { reason: "Ligacao desligada manualmente em Conectar MCP." },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["mcp", "grants"] })
      toast.success("Ligação desligada. O acesso da IA é cortado imediatamente.")
    },
    onError: (err: Error) => {
      toast.error(err.message || "Falha ao desligar a ligação.")
    },
  })

  const stores = storesQuery.data?.stores ?? []
  const enabledStores = useMemo(
    () => stores.filter((store) => store.authorization.enabled).length,
    [stores]
  )
  const connectedApps = useMemo(
    () => toConnectedApps(grantsQuery.data?.grants ?? []),
    [grantsQuery.data]
  )

  const fallbackOrigin =
    typeof window !== "undefined" ? window.location.origin.replace(/\/+$/, "") : ""
  const mcpUrl = (
    statusQuery.data?.mcp_url ||
    storesQuery.data?.mcp_url ||
    `${fallbackOrigin}/mcp`
  ).replace(/\/+$/, "")

  const isChecking = statusQuery.isFetching
  const isInitialLoading =
    !statusQuery.data &&
    !storesQuery.data &&
    !grantsQuery.data &&
    (statusQuery.isLoading || storesQuery.isLoading || grantsQuery.isLoading)

  const openConnect = (appId?: McpAppId) => {
    setSheetAppId(appId ?? null)
    setSheetOpen(true)
  }

  const closeConnect = () => {
    setSheetOpen(false)
    setSheetAppId(null)
    if (searchParams.has("connect") || searchParams.has("app")) {
      setSearchParams({}, { replace: true })
    }
  }

  const manageAuth = () => {
    closeConnect()
    navigateAdmin(MCP_AUTH_ROUTE)
  }

  const refresh = () => {
    void statusQuery.refetch()
    void storesQuery.refetch()
    queryClient.invalidateQueries({ queryKey: ["mcp", "grants"] })
  }

  if (isInitialLoading) {
    return <AppsViewSkeleton />
  }

  return (
    <>
      <AppsView
        mcpUrl={mcpUrl}
        status={statusQuery.data ?? null}
        isChecking={isChecking}
        statusError={statusQuery.isError}
        enabledStores={enabledStores}
        totalStores={stores.length}
        connectedApps={connectedApps}
        busyGrantId={
          revokeMutation.isPending ? (revokeMutation.variables ?? null) : null
        }
        onOpenConnect={openConnect}
        onRefresh={refresh}
        onManageAuth={() => navigateAdmin(MCP_AUTH_ROUTE)}
        onRevoke={(grantId) => revokeMutation.mutate(grantId)}
      />

      {sheetOpen && (
        <ConnectMcpSheet
          mcpUrl={mcpUrl}
          status={statusQuery.data ?? null}
          isChecking={isChecking}
          statusError={statusQuery.isError}
          connectedApps={connectedApps}
          enabledStores={enabledStores}
          totalStores={stores.length}
          initialAppId={sheetAppId}
          onClose={closeConnect}
          onRefreshStatus={refresh}
          onManageAuth={manageAuth}
        />
      )}
    </>
  )
}

export default ConnectMcpPage
