import { toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { useSearchParams } from "react-router-dom"
import AppsView from "../../../components/apps/apps-view"
import ConnectMcpSheet from "../../../components/apps/connect-mcp-sheet"
import { AppsViewSkeleton } from "../../../components/apps/skeletons"
import { sdk } from "../../../lib/client"
import {
  isMcpAppId,
  notifyMcpChanged,
  toConnectedApps,
  type McpAppId,
  type McpGrantLike,
  type McpServerStatus,
  type McpStoreRow,
} from "../../../lib/mcp-apps"

type StoresResponse = {
  mcp_url: string
  oauth_issuer: string
  stores: McpStoreRow[]
}

type StoreMutationInput = {
  storeId: string
  enabled: boolean
}

const ConnectMcpPage = () => {
  const queryClient = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()
  const [sheetOpen, setSheetOpen] = useState(false)
  const [sheetAppId, setSheetAppId] = useState<McpAppId | null>(null)

  useEffect(() => {
    if (searchParams.get("connect") !== "1") {
      setSheetOpen(false)
      setSheetAppId(null)
      return
    }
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
        body: { reason: "Ligacao desligada manualmente em Aplicativos." },
      }),
    onSuccess: (_data, grantId) => {
      const revokedAt = new Date().toISOString()
      queryClient.setQueryData<{ grants: McpGrantLike[] }>(
        ["mcp", "grants"],
        (current) =>
          current
            ? {
                grants: current.grants.map((grant) =>
                  grant.id === grantId ? { ...grant, revoked_at: revokedAt } : grant
                ),
              }
            : current
      )
      notifyMcpChanged()
      void queryClient.invalidateQueries({ queryKey: ["mcp", "grants"] })
      toast.success("Ligação desligada. O acesso da IA é cortado imediatamente.")
    },
    onError: (err: Error) => {
      toast.error(err.message || "Falha ao desligar a ligação.")
    },
  })

  const storeAuthMutation = useMutation({
    mutationFn: ({ storeId, enabled }: StoreMutationInput) =>
      sdk.client.fetch(`/admin/mystore/mcp/stores/${storeId}`, {
        method: "PUT",
        body: { enabled },
      }),
    onSuccess: (_data, { enabled }) => {
      void queryClient.invalidateQueries({ queryKey: ["mcp", "stores"] })
      toast.success(
        enabled
          ? "Loja autorizada. As IAs já podem entrar nela."
          : "Loja retirada do MCP. O acesso é cortado imediatamente."
      )
    },
    onError: (err: Error) => {
      toast.error(err.message || "Falha ao atualizar a loja.")
    },
  })

  const stores = storesQuery.data?.stores ?? []
  const connectedApps = toConnectedApps(grantsQuery.data?.grants ?? [])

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

  const refresh = () => {
    void statusQuery.refetch()
    void storesQuery.refetch()
    void queryClient.invalidateQueries({ queryKey: ["mcp", "grants"] })
  }

  const toggleStore = (storeId: string, enabled: boolean) => {
    storeAuthMutation.mutate({ storeId, enabled })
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
        stores={stores}
        storesError={storesQuery.isError}
        connectedApps={connectedApps}
        updatingStoreId={
          storeAuthMutation.isPending
            ? (storeAuthMutation.variables?.storeId ?? null)
            : null
        }
        busyGrantId={
          revokeMutation.isPending ? (revokeMutation.variables ?? null) : null
        }
        onOpenConnect={openConnect}
        onRefresh={refresh}
        onToggleStore={toggleStore}
        onRevoke={(grantId) => revokeMutation.mutate(grantId)}
      />

      {sheetOpen && (
        <ConnectMcpSheet
          mcpUrl={mcpUrl}
          status={statusQuery.data ?? null}
          isChecking={isChecking}
          statusError={statusQuery.isError}
          connectedApps={connectedApps}
          stores={stores}
          storesError={storesQuery.isError}
          updatingStoreId={
            storeAuthMutation.isPending
              ? (storeAuthMutation.variables?.storeId ?? null)
              : null
          }
          initialAppId={sheetAppId}
          onClose={closeConnect}
          onRefreshStatus={refresh}
          onToggleStore={toggleStore}
        />
      )}
    </>
  )
}

export default ConnectMcpPage
