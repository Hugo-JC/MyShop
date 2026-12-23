import { defineRouteConfig } from "@medusajs/admin-sdk"
import { toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useMemo, useState } from "react"
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Link2,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  Store,
  Trash2,
  X,
} from "../../../components/icons"
import McpAppLogo from "../../../components/apps/mcp-app-logo"
import { PageHeader } from "../../../components/shared/page-header"
import { ResourceCard } from "../../../components/shared/resource-card"
import { StatusBadge } from "../../../components/shared/status-badge"
import { Button } from "../../../components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../../components/ui/dialog"
import { Input } from "../../../components/ui/input"
import { Label } from "../../../components/ui/label"
import { navigateAdmin } from "../../../lib/active-store"
import { sdk } from "../../../lib/client"
import { resolveMcpAppId } from "../../../lib/mcp-apps"

type TabKey = "stores" | "grants" | "approvals" | "audit"

type StoreAuthRow = {
  id: string
  name: string
  slug: string
  status: string
  primary_domain: string | null
  default_country_code: string | null
  authorization: {
    enabled: boolean
    access_mode: "full" | "read_only" | "disabled"
    allowed_domains: string[]
    max_bulk_items: number
    max_discount_percent_auto: number
    require_approval_for_publish: boolean
    require_approval_for_delete: boolean
    require_approval_for_finance: boolean
    updated_by: string | null
    updated_at: string | null
  }
}

type StoresResponse = {
  mcp_url: string
  oauth_issuer: string
  available_domains: Array<{ key: string; label: string }>
  stores: StoreAuthRow[]
}

type GrantRow = {
  id: string
  grant_type: "oauth" | "pat"
  owner_user_id: string
  client_id: string
  client_name: string
  token_prefix: string | null
  scopes: string[]
  allowed_store_mode: "all_authorized" | "selected"
  allowed_store_ids: string[]
  active_store: { id: string; slug: string; name: string } | null
  expires_at: string | null
  last_used_at: string | null
  revoked_at: string | null
  revoke_reason: string | null
  created_at: string
}

type ApprovalRow = {
  id: string
  client_id: string
  requested_by_user_id: string
  store: { id: string; name: string; slug: string } | null
  tool_name: string
  risk_category: string
  risk_label: string
  impact_summary: string
  payload_json: Record<string, unknown>
  status: string
  expires_at: string
  decided_by_user_id: string | null
  decided_at: string | null
  execution_result_json: Record<string, unknown> | null
  created_at: string
}

type AuditRow = {
  id: string
  correlation_id: string
  client_id: string | null
  store_id: string | null
  store_slug: string | null
  tool_name: string
  action_kind: string
  decision: string
  sanitized_args: Record<string, unknown> | null
  result_summary: string | null
  duration_ms: number
  created_at: string
}

const ALL_SCOPES = [
  "mcp:read",
  "stores:read",
  "stores:write",
  "catalog:read",
  "catalog:write",
  "inventory:write",
  "orders:read",
  "orders:write",
  "customers:read",
  "discounts:write",
  "themes:read",
  "themes:draft",
  "themes:publish",
  "media:write",
  "finance:approve",
  "notifications:send",
] as const

function formatDateTime(value?: string | null) {
  if (!value) return "—"
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return "—"
  return d.toLocaleString("pt-PT", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

function formatTtl(expiresAt: string) {
  const diffMs = new Date(expiresAt).getTime() - Date.now()
  if (diffMs <= 0) return "Expirado"
  const mins = Math.floor(diffMs / 60000)
  if (mins >= 60) {
    const hrs = Math.floor(mins / 60)
    return `${hrs}h ${mins % 60}m`
  }
  return `${Math.max(1, mins)}m`
}

function decisionTone(decision: string): "green" | "orange" | "red" | "blue" | "neutral" {
  if (decision === "allowed") return "green"
  if (decision === "pending_approval") return "orange"
  if (decision === "rate_limited") return "blue"
  if (decision.startsWith("blocked") || decision === "error") return "red"
  return "neutral"
}

function statusTone(status: string): "green" | "orange" | "red" | "blue" | "neutral" {
  if (status === "executed" || status === "approved") return "green"
  if (status === "pending") return "orange"
  if (status === "rejected" || status === "failed") return "red"
  if (status === "expired") return "neutral"
  return "blue"
}

function RowsSkeleton({ label, rows = 4 }: { label: string; rows?: number }) {
  return (
    <div role="status" aria-live="polite" aria-label={label}>
      <div aria-hidden="true" className="divide-y divide-[var(--border-base)]">
        {Array.from({ length: rows }).map((_, index) => (
          <div key={index} className="flex items-center gap-3 px-4 py-3.5">
            <span className="h-9 w-9 shrink-0 animate-pulse rounded-[11px] bg-[var(--bg-subtle-hover)]" />
            <div className="flex-1 space-y-2">
              <span className="block h-3 w-40 max-w-[45%] animate-pulse rounded bg-[var(--bg-subtle-hover)]" />
              <span className="block h-2.5 w-24 animate-pulse rounded bg-[var(--bg-subtle-hover)]" />
            </div>
            <span className="h-6 w-20 animate-pulse rounded-full bg-[var(--bg-subtle-hover)]" />
          </div>
        ))}
      </div>
      <span className="sr-only">{label}…</span>
    </div>
  )
}

const McpAuthorizationsPage = () => {
  const queryClient = useQueryClient()
  const [activeTab, setActiveTab] = useState<TabKey>("stores")

  const [editingStore, setEditingStore] = useState<StoreAuthRow | null>(null)
  const [storeDraft, setStoreDraft] = useState<StoreAuthRow["authorization"] | null>(null)

  const [patDialogOpen, setPatDialogOpen] = useState(false)
  const [createdToken, setCreatedToken] = useState<string | null>(null)
  const [patLabel, setPatLabel] = useState("")
  const [patDays, setPatDays] = useState<"30" | "90" | "365">("90")
  const [patStoreMode, setPatStoreMode] = useState<"all_authorized" | "selected">("selected")
  const [patStoreIds, setPatStoreIds] = useState<string[]>([])
  const [patScopes, setPatScopes] = useState<string[]>([
    "mcp:read",
    "stores:read",
    "catalog:read",
    "catalog:write",
    "orders:read",
    "themes:read",
    "themes:draft",
  ])

  const [approvalStatusFilter, setApprovalStatusFilter] = useState("all")
  const [auditStoreFilter, setAuditStoreFilter] = useState("")
  const [auditToolFilter, setAuditToolFilter] = useState("")
  const [auditDecisionFilter, setAuditDecisionFilter] = useState("")

  const storesQuery = useQuery({
    queryKey: ["mcp", "stores"],
    queryFn: () => sdk.client.fetch<StoresResponse>("/admin/mystore/mcp/stores"),
  })

  const grantsQuery = useQuery({
    queryKey: ["mcp", "grants"],
    queryFn: () => sdk.client.fetch<{ grants: GrantRow[] }>("/admin/mystore/mcp/grants"),
  })

  const approvalsQuery = useQuery({
    queryKey: ["mcp", "approvals", approvalStatusFilter],
    queryFn: () => {
      const params = new URLSearchParams()
      if (approvalStatusFilter !== "all") params.set("status", approvalStatusFilter)
      const qs = params.toString()
      return sdk.client.fetch<{ pending_count: number; actions: ApprovalRow[] }>(
        `/admin/mystore/mcp/approvals${qs ? `?${qs}` : ""}`
      )
    },
    refetchInterval: activeTab === "approvals" ? 15000 : false,
  })

  const auditQuery = useQuery({
    queryKey: ["mcp", "audit", auditStoreFilter, auditToolFilter, auditDecisionFilter],
    queryFn: () => {
      const params = new URLSearchParams({ limit: "60" })
      if (auditStoreFilter) params.set("store_id", auditStoreFilter)
      if (auditToolFilter.trim()) params.set("tool_name", auditToolFilter.trim())
      if (auditDecisionFilter) params.set("decision", auditDecisionFilter)
      return sdk.client.fetch<{ logs: AuditRow[]; count: number }>(
        `/admin/mystore/mcp/audit?${params.toString()}`
      )
    },
    enabled: activeTab === "audit",
  })

  const updateStoreMutation = useMutation({
    mutationFn: (payload: {
      storeId: string
      body: Partial<StoreAuthRow["authorization"]> & { enabled: boolean }
    }) =>
      sdk.client.fetch(`/admin/mystore/mcp/stores/${payload.storeId}`, {
        method: "PUT",
        body: payload.body,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["mcp", "stores"] })
      setEditingStore(null)
      setStoreDraft(null)
      toast.success("Autorizacao MCP da loja atualizada.")
    },
    onError: (err: Error) => {
      toast.error(err.message || "Falha ao atualizar autorizacao MCP.")
    },
  })

  const removeStoreMutation = useMutation({
    mutationFn: (storeId: string) =>
      sdk.client.fetch(`/admin/mystore/mcp/stores/${storeId}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["mcp", "stores"] })
      queryClient.invalidateQueries({ queryKey: ["mcp", "grants"] })
      toast.success("Loja removida do MCP imediatamente.")
    },
    onError: (err: Error) => {
      toast.error(err.message || "Falha ao remover loja do MCP.")
    },
  })

  const revokeGrantMutation = useMutation({
    mutationFn: (grantId: string) =>
      sdk.client.fetch(`/admin/mystore/mcp/grants/${grantId}/revoke`, {
        method: "POST",
        body: { reason: "Revogado manualmente em Autorizacoes MCP." },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["mcp", "grants"] })
      toast.success("Ligacao/chave revogada com sucesso.")
    },
    onError: (err: Error) => {
      toast.error(err.message || "Falha ao revogar ligacao.")
    },
  })

  const createPatMutation = useMutation({
    mutationFn: () =>
      sdk.client.fetch<{ token: string; token_prefix: string }>(
        "/admin/mystore/mcp/tokens",
        {
          method: "POST",
          body: {
            label: patLabel.trim(),
            expires_in_days: Number(patDays),
            allowed_store_mode: patStoreMode,
            allowed_store_ids: patStoreMode === "selected" ? patStoreIds : [],
            scopes: patScopes,
          },
        }
      ),
    onSuccess: (data) => {
      setCreatedToken(data.token)
      queryClient.invalidateQueries({ queryKey: ["mcp", "grants"] })
      toast.success("Chave Bearer gerada. Copie agora — nao sera mostrada novamente.")
    },
    onError: (err: Error) => {
      toast.error(err.message || "Falha ao gerar chave Bearer.")
    },
  })

  const approveActionMutation = useMutation({
    mutationFn: (actionId: string) =>
      sdk.client.fetch(`/admin/mystore/mcp/approvals/${actionId}/approve`, {
        method: "POST",
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["mcp", "approvals"] })
      queryClient.invalidateQueries({ queryKey: ["mcp", "audit"] })
      toast.success("Acao aprovada e executada com sucesso.")
    },
    onError: (err: Error) => {
      queryClient.invalidateQueries({ queryKey: ["mcp", "approvals"] })
      toast.error(err.message || "Falha ao aprovar/executar acao.")
    },
  })

  const rejectActionMutation = useMutation({
    mutationFn: (actionId: string) =>
      sdk.client.fetch(`/admin/mystore/mcp/approvals/${actionId}/reject`, {
        method: "POST",
        body: { reason: "Rejeitado pelo lojista no painel Admin." },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["mcp", "approvals"] })
      queryClient.invalidateQueries({ queryKey: ["mcp", "audit"] })
      toast.success("Pedido rejeitado.")
    },
    onError: (err: Error) => {
      toast.error(err.message || "Falha ao rejeitar pedido.")
    },
  })

  const stores = storesQuery.data?.stores ?? []
  const enabledStores = useMemo(
    () => stores.filter((s) => s.authorization.enabled),
    [stores]
  )
  const pendingCount = approvalsQuery.data?.pending_count ?? 0

  const copyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value)
      toast.success(`${label} copiado.`)
    } catch {
      toast.error("Nao foi possivel copiar automaticamente.")
    }
  }

  const openStoreConfig = (store: StoreAuthRow) => {
    setEditingStore(store)
    setStoreDraft({ ...store.authorization })
  }

  const resetPatModal = () => {
    setCreatedToken(null)
    setPatLabel("")
    setPatDays("90")
    setPatStoreMode("selected")
    setPatStoreIds(enabledStores[0] ? [enabledStores[0].id] : [])
    setPatDialogOpen(true)
  }

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Autorizações MCP"
        subtitle="Gerencie quais lojas agentes de IA (ChatGPT, Claude e clientes MCP) podem aceder, aprove ações sensíveis e revogue ligações instantaneamente."
        icon={<ShieldCheck className="h-4 w-4" />}
        badge={
          <StatusBadge tone={enabledStores.length > 0 ? "green" : "neutral"} dot>
            {enabledStores.length} loja(s) ativa(s)
          </StatusBadge>
        }
        secondaryActions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigateAdmin("/app/apps/mcp")}
            >
              <Link2 size={14} />
              Aplicativos
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                queryClient.invalidateQueries({ queryKey: ["mcp"] })
              }}
            >
              <RefreshCw size={14} />
              Atualizar
            </Button>
          </>
        }
        primaryAction={
          storesQuery.data?.mcp_url ? (
            <Button
              size="sm"
              onClick={() => copyText(storesQuery.data.mcp_url, "URL MCP")}
            >
              <Copy size={14} />
              Copiar URL MCP
            </Button>
          ) : undefined
        }
      />

      {storesQuery.data?.mcp_url && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-base)] bg-[var(--bg-subtle)] px-4 py-3 text-[13px]">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link2 size={16} className="shrink-0 text-[var(--fg-muted)]" />
            <span className="font-medium text-[var(--fg-subtle)]">Endpoint Remoto:</span>
            <code className="truncate rounded bg-[var(--bg-base)] px-2 py-0.5 font-mono text-[12px] text-[var(--fg-base)]">
              {storesQuery.data.mcp_url}
            </code>
          </div>
          <span className="text-[12px] text-[var(--fg-muted)]">
            OAuth 2.1 + PKCE S256
          </span>
        </div>
      )}

      <div
        className="flex flex-wrap gap-1.5"
        role="tablist"
        aria-label="Secções de autorizações MCP"
      >
        {[
          { key: "stores" as TabKey, label: "Lojas Autorizadas" },
          { key: "grants" as TabKey, label: "Clientes e Chaves" },
          {
            key: "approvals" as TabKey,
            label: "Aprovações Pendentes",
            count: pendingCount,
          },
          { key: "audit" as TabKey, label: "Auditoria" },
        ].map((tab) => {
          const isActive = activeTab === tab.key
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-[12.5px] font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-interactive)] ${
                isActive
                  ? "bg-[var(--button-inverted)] text-[var(--button-inverted-fg)] shadow-[var(--buttons-inverted)]"
                  : "text-[var(--fg-subtle)] hover:bg-[var(--bg-subtle)] hover:text-[var(--fg-base)]"
              }`}
            >
              {tab.label}
              {typeof tab.count === "number" && tab.count > 0 && (
                <StatusBadge tone="orange" variant="solid">
                  {tab.count}
                </StatusBadge>
              )}
            </button>
          )
        })}
      </div>

      {activeTab === "stores" && (
        <ResourceCard
          title="Controlo por Loja"
          description="Desativar ou remover uma loja bloqueia imediatamente todas as sessões OAuth e chaves Bearer para essa loja."
          noPadding
        >
          {storesQuery.isLoading ? (
            <RowsSkeleton label="A carregar lojas" rows={3} />
          ) : storesQuery.isError ? (
            <div className="p-6 text-[13.5px] text-red-600">
              Erro ao carregar autorizações MCP. Confirme que as migrações da base de dados foram aplicadas.
            </div>
          ) : stores.length === 0 ? (
            <div className="p-6 text-[13.5px] text-[var(--fg-muted)]">
              Nenhuma loja encontrada.
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-base)]">
              {stores.map((store) => {
                const auth = store.authorization
                return (
                  <div
                    key={store.id}
                    className="flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Store size={15} className="text-[var(--fg-muted)]" />
                        <span className="font-semibold text-[var(--fg-base)]">
                          {store.name}
                        </span>
                        <code className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[11.5px] text-[var(--fg-subtle)]">
                          {store.slug}
                        </code>
                        <StatusBadge
                          tone={
                            !auth.enabled
                              ? "neutral"
                              : auth.access_mode === "full"
                                ? "green"
                                : "blue"
                          }
                          dot
                        >
                          {!auth.enabled
                            ? "Desativada no MCP"
                            : auth.access_mode === "full"
                              ? "Acesso Total (com limites)"
                              : "Apenas Leitura"}
                        </StatusBadge>
                      </div>
                      <p className="text-[12.5px] text-[var(--fg-muted)]">
                        {auth.allowed_domains.length} domínio(s) | Lote máx.:{" "}
                        {auth.max_bulk_items} | Desconto auto máx.:{" "}
                        {auth.max_discount_percent_auto}%
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        variant={auth.enabled ? "secondary" : "primary"}
                        size="sm"
                        loading={updateStoreMutation.isPending}
                        onClick={() =>
                          updateStoreMutation.mutate({
                            storeId: store.id,
                            body: {
                              enabled: !auth.enabled,
                              access_mode: !auth.enabled ? "full" : "disabled",
                            },
                          })
                        }
                      >
                        {auth.enabled ? "Desligar" : "Ativar MCP"}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openStoreConfig(store)}
                      >
                        Configurar Limites
                      </Button>
                      {auth.enabled && (
                        <Button
                          variant="destructive"
                          size="sm"
                          loading={removeStoreMutation.isPending}
                          onClick={() => removeStoreMutation.mutate(store.id)}
                        >
                          <Trash2 size={14} />
                          Remover do MCP
                        </Button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </ResourceCard>
      )}

      {activeTab === "grants" && (
        <ResourceCard
          title="Clientes OAuth e Chaves Bearer"
          description="Sessões de ChatGPT/Claude (OAuth 2.1) e chaves técnicas para Cursor/CLI."
          action={
            <Button size="sm" onClick={resetPatModal}>
              <Plus size={14} />
              Gerar Chave Bearer
            </Button>
          }
          noPadding
        >
          {grantsQuery.isLoading ? (
            <RowsSkeleton label="A carregar sessões" />
          ) : (grantsQuery.data?.grants ?? []).length === 0 ? (
            <div className="p-6 text-[13.5px] text-[var(--fg-muted)]">
              Nenhuma sessão OAuth ou chave Bearer criada ainda.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead className="border-b border-[var(--border-base)] bg-[var(--bg-subtle)] text-[12px] text-[var(--fg-muted)]">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Cliente / Etiqueta</th>
                    <th className="px-4 py-2.5 font-medium">Tipo</th>
                    <th className="px-4 py-2.5 font-medium">Lojas</th>
                    <th className="px-4 py-2.5 font-medium">Último uso</th>
                    <th className="px-4 py-2.5 font-medium">Estado</th>
                    <th className="px-4 py-2.5 text-right font-medium">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-base)]">
                  {(grantsQuery.data?.grants ?? []).map((grant) => {
                    const isRevoked = Boolean(grant.revoked_at)
                    const isExpired =
                      !isRevoked &&
                      grant.expires_at &&
                      new Date(grant.expires_at) <= new Date()
                    return (
                      <tr key={grant.id}>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] border border-[var(--border-base)] bg-[var(--bg-subtle)] text-[var(--myshop-text-strong)]">
                              <McpAppLogo
                                appId={resolveMcpAppId(grant.client_name)}
                                size={18}
                              />
                            </span>
                            <div className="min-w-0">
                              <div className="truncate font-medium text-[var(--fg-base)]">
                                {grant.client_name}
                              </div>
                              <div className="font-mono text-[11.5px] text-[var(--fg-muted)]">
                                {grant.token_prefix ? `${grant.token_prefix}...` : grant.client_id}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge tone={grant.grant_type === "oauth" ? "blue" : "neutral"}>
                            {grant.grant_type === "oauth" ? "OAuth 2.1" : "Bearer PAT"}
                          </StatusBadge>
                        </td>
                        <td className="px-4 py-3 text-[var(--fg-subtle)]">
                          {grant.allowed_store_mode === "all_authorized"
                            ? "Todas autorizadas"
                            : `${grant.allowed_store_ids.length} selecionada(s)`}
                          {grant.active_store && (
                            <div className="text-[11.5px] text-[var(--fg-muted)]">
                              Ativa: {grant.active_store.slug}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-[var(--fg-muted)]">
                          {formatDateTime(grant.last_used_at)}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge
                            tone={isRevoked ? "red" : isExpired ? "neutral" : "green"}
                            dot
                          >
                            {isRevoked ? "Revogado" : isExpired ? "Expirado" : "Ativo"}
                          </StatusBadge>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {!isRevoked && (
                            <Button
                              variant="destructive"
                              size="sm"
                              loading={revokeGrantMutation.isPending}
                              onClick={() => revokeGrantMutation.mutate(grant.id)}
                            >
                              Revogar
                            </Button>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </ResourceCard>
      )}

      {activeTab === "approvals" && (
        <ResourceCard
          title="Fila de Aprovação Humana (2 Passos)"
          description="Exclusões, finanças, descontos altos, lotes grandes, publicação de tema e alterações estruturais de loja exigem aprovação aqui."
          action={
            <select
              value={approvalStatusFilter}
              onChange={(e) => setApprovalStatusFilter(e.target.value)}
              className="h-8 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-field)] px-2.5 text-[12.5px] text-[var(--fg-base)]"
            >
              <option value="all">Todos os estados</option>
              <option value="pending">Pendentes</option>
              <option value="executed">Executados</option>
              <option value="rejected">Rejeitados</option>
              <option value="expired">Expirados</option>
              <option value="failed">Falhados</option>
            </select>
          }
          noPadding
        >
          {approvalsQuery.isLoading ? (
            <RowsSkeleton label="A carregar aprovações" rows={3} />
          ) : (approvalsQuery.data?.actions ?? []).length === 0 ? (
            <div className="p-6 text-[13.5px] text-[var(--fg-muted)]">
              Nenhum pedido de aprovação encontrado.
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-base)]">
              {(approvalsQuery.data?.actions ?? []).map((action) => (
                <div key={action.id} className="space-y-3 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge tone={statusTone(action.status)} dot>
                          {action.status}
                        </StatusBadge>
                        <StatusBadge tone="orange">{action.risk_label}</StatusBadge>
                        <code className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[12px] text-[var(--fg-base)]">
                          {action.tool_name}
                        </code>
                        {action.store && (
                          <span className="text-[12.5px] text-[var(--fg-muted)]">
                            Loja: <strong>{action.store.slug}</strong>
                          </span>
                        )}
                      </div>
                      <p className="text-[13.5px] text-[var(--fg-base)]">
                        {action.impact_summary}
                      </p>
                      <div className="flex flex-wrap items-center gap-3 text-[12px] text-[var(--fg-muted)]">
                        <span className="inline-flex items-center gap-1">
                          <Clock size={13} />
                          TTL: {action.status === "pending" ? formatTtl(action.expires_at) : formatDateTime(action.expires_at)}
                        </span>
                        <span>Cliente: {action.client_id}</span>
                      </div>
                    </div>

                    {action.status === "pending" && (
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          loading={rejectActionMutation.isPending}
                          onClick={() => rejectActionMutation.mutate(action.id)}
                        >
                          <X size={14} />
                          Rejeitar
                        </Button>
                        <Button
                          size="sm"
                          loading={approveActionMutation.isPending}
                          onClick={() => approveActionMutation.mutate(action.id)}
                        >
                          <CheckCircle2 size={14} />
                          Aprovar e Executar
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </ResourceCard>
      )}

      {activeTab === "audit" && (
        <ResourceCard
          title="Registo de Auditoria MCP"
          description="Histórico sanitizado (sem segredos nem dados pessoais completos) de todas as chamadas e decisões."
          action={
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={auditStoreFilter}
                onChange={(e) => setAuditStoreFilter(e.target.value)}
                className="h-8 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-field)] px-2 text-[12px]"
              >
                <option value="">Todas as lojas</option>
                {stores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.slug}
                  </option>
                ))}
              </select>
              <Input
                value={auditToolFilter}
                onChange={(e) => setAuditToolFilter(e.target.value)}
                placeholder="Filtrar ferramenta..."
                className="h-8 w-44 text-[12px]"
              />
              <select
                value={auditDecisionFilter}
                onChange={(e) => setAuditDecisionFilter(e.target.value)}
                className="h-8 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-field)] px-2 text-[12px]"
              >
                <option value="">Todas as decisões</option>
                <option value="allowed">allowed</option>
                <option value="pending_approval">pending_approval</option>
                <option value="blocked_policy">blocked_policy</option>
                <option value="blocked_store_revoked">blocked_store_revoked</option>
                <option value="blocked_scope">blocked_scope</option>
                <option value="rate_limited">rate_limited</option>
                <option value="error">error</option>
              </select>
            </div>
          }
          noPadding
        >
          {auditQuery.isLoading ? (
            <RowsSkeleton label="A carregar auditoria" rows={5} />
          ) : (auditQuery.data?.logs ?? []).length === 0 ? (
            <div className="p-6 text-[13.5px] text-[var(--fg-muted)]">
              Sem registos para os filtros selecionados.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[12.5px]">
                <thead className="border-b border-[var(--border-base)] bg-[var(--bg-subtle)] text-[11.5px] text-[var(--fg-muted)]">
                  <tr>
                    <th className="px-4 py-2 font-medium">Data</th>
                    <th className="px-4 py-2 font-medium">Loja</th>
                    <th className="px-4 py-2 font-medium">Ferramenta</th>
                    <th className="px-4 py-2 font-medium">Decisão</th>
                    <th className="px-4 py-2 font-medium">Resumo</th>
                    <th className="px-4 py-2 text-right font-medium">ms</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-base)]">
                  {(auditQuery.data?.logs ?? []).map((log) => (
                    <tr key={log.id}>
                      <td className="whitespace-nowrap px-4 py-2.5 text-[var(--fg-muted)]">
                        {formatDateTime(log.created_at)}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[11.5px]">
                        {log.store_slug || "—"}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[11.5px] text-[var(--fg-base)]">
                        {log.tool_name}
                      </td>
                      <td className="px-4 py-2.5">
                        <StatusBadge tone={decisionTone(log.decision)}>
                          {log.decision}
                        </StatusBadge>
                      </td>
                      <td className="max-w-md truncate px-4 py-2.5 text-[var(--fg-subtle)]">
                        {log.result_summary || "—"}
                      </td>
                      <td className="px-4 py-2.5 text-right text-[var(--fg-muted)]">
                        {log.duration_ms}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </ResourceCard>
      )}

      <Dialog
        open={Boolean(editingStore && storeDraft)}
        onOpenChange={(open) => {
          if (!open) {
            setEditingStore(null)
            setStoreDraft(null)
          }
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              Limites MCP — {editingStore?.name}
            </DialogTitle>
            <DialogDescription>
              Configure o modo de acesso, domínios permitidos e limites automáticos para agentes de IA nesta loja.
            </DialogDescription>
          </DialogHeader>
          {editingStore && storeDraft && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Modo de acesso</Label>
                  <select
                    value={storeDraft.enabled ? storeDraft.access_mode : "disabled"}
                    onChange={(e) => {
                      const val = e.target.value as "full" | "read_only" | "disabled"
                      setStoreDraft({
                        ...storeDraft,
                        enabled: val !== "disabled",
                        access_mode: val,
                      })
                    }}
                    className="h-9 w-full rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-field)] px-3 text-[13px]"
                  >
                    <option value="full">Acesso Total (com aprovações)</option>
                    <option value="read_only">Apenas Leitura</option>
                    <option value="disabled">Desativada</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label>Máx. itens em lote</Label>
                  <Input
                    type="number"
                    min={1}
                    max={200}
                    value={storeDraft.max_bulk_items}
                    onChange={(e) =>
                      setStoreDraft({
                        ...storeDraft,
                        max_bulk_items: Math.max(1, Math.min(200, Number(e.target.value) || 1)),
                      })
                    }
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Desconto automático máximo (%)</Label>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={storeDraft.max_discount_percent_auto}
                  onChange={(e) =>
                    setStoreDraft({
                      ...storeDraft,
                      max_discount_percent_auto: Math.max(
                        0,
                        Math.min(100, Number(e.target.value) || 0)
                      ),
                    })
                  }
                />
              </div>

              <div className="space-y-2">
                <Label>Domínios permitidos</Label>
                <div className="grid grid-cols-2 gap-2">
                  {(storesQuery.data?.available_domains ?? []).map((dom) => {
                    const checked = storeDraft.allowed_domains.includes(dom.key)
                    return (
                      <label
                        key={dom.key}
                        className="flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--border-base)] px-2.5 py-2 text-[12.5px]"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            const next = checked
                              ? storeDraft.allowed_domains.filter((d) => d !== dom.key)
                              : [...storeDraft.allowed_domains, dom.key]
                            setStoreDraft({ ...storeDraft, allowed_domains: next })
                          }}
                        />
                        <span>{dom.label}</span>
                      </label>
                    )
                  })}
                </div>
              </div>

              <div className="space-y-2 rounded-lg border border-[var(--border-base)] bg-[var(--bg-subtle)] p-3 text-[12.5px]">
                <div className="flex items-center gap-1.5 font-medium text-[var(--fg-base)]">
                  <Lock size={14} />
                  Aprovações obrigatórias em 2 passos
                </div>
                {[
                  {
                    key: "require_approval_for_publish" as const,
                    label: "Publicar ou reverter tema ao vivo",
                  },
                  {
                    key: "require_approval_for_delete" as const,
                    label: "Exclusões (produtos, coleções, categorias, promoções)",
                  },
                  {
                    key: "require_approval_for_finance" as const,
                    label: "Operações financeiras e cancelamentos",
                  },
                ].map((item) => (
                  <label key={item.key} className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={storeDraft[item.key]}
                      onChange={(e) =>
                        setStoreDraft({ ...storeDraft, [item.key]: e.target.checked })
                      }
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setEditingStore(null)
                setStoreDraft(null)
              }}
            >
              Cancelar
            </Button>
            <Button
              loading={updateStoreMutation.isPending}
              onClick={() => {
                if (!editingStore || !storeDraft) return
                updateStoreMutation.mutate({
                  storeId: editingStore.id,
                  body: storeDraft,
                })
              }}
            >
              <Check size={14} />
              Guardar Limites
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={patDialogOpen} onOpenChange={setPatDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Gerar Chave Bearer MCP</DialogTitle>
            <DialogDescription>
              Para clientes técnicos (Cursor, Claude Desktop local ou CLI). Para ChatGPT e Claude web, prefira OAuth 2.1.
            </DialogDescription>
          </DialogHeader>

          {createdToken ? (
            <div className="space-y-4">
              <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-[12.5px] text-amber-900">
                <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                <span>
                  Copie esta chave agora. Por segurança, ela é guardada apenas como resumo criptográfico e não voltará a aparecer.
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Input readOnly value={createdToken} className="font-mono text-[12px]" />
                <Button
                  size="sm"
                  onClick={() => copyText(createdToken, "Chave Bearer")}
                >
                  <Copy size={14} />
                  Copiar
                </Button>
              </div>
              <DialogFooter>
                <Button onClick={() => setPatDialogOpen(false)}>Concluir</Button>
              </DialogFooter>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2 space-y-1.5">
                  <Label>Etiqueta</Label>
                  <Input
                    value={patLabel}
                    onChange={(e) => setPatLabel(e.target.value)}
                    placeholder="Ex.: Cursor MacBook"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Validade</Label>
                  <select
                    value={patDays}
                    onChange={(e) => setPatDays(e.target.value as "30" | "90" | "365")}
                    className="h-9 w-full rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-field)] px-2.5 text-[13px]"
                  >
                    <option value="30">30 dias</option>
                    <option value="90">90 dias</option>
                    <option value="365">365 dias</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Âmbito de lojas</Label>
                <div className="flex gap-4 text-[13px]">
                  <label className="flex cursor-pointer items-center gap-1.5">
                    <input
                      type="radio"
                      checked={patStoreMode === "selected"}
                      onChange={() => setPatStoreMode("selected")}
                    />
                    Lojas selecionadas
                  </label>
                  <label className="flex cursor-pointer items-center gap-1.5">
                    <input
                      type="radio"
                      checked={patStoreMode === "all_authorized"}
                      onChange={() => setPatStoreMode("all_authorized")}
                    />
                    Todas as autorizadas
                  </label>
                </div>
                {patStoreMode === "selected" && (
                  <div className="max-h-32 space-y-1 overflow-y-auto rounded-lg border border-[var(--border-base)] p-2">
                    {enabledStores.length === 0 ? (
                      <p className="text-[12px] text-[var(--fg-muted)]">
                        Ative pelo menos uma loja primeiro na aba Lojas Autorizadas.
                      </p>
                    ) : (
                      enabledStores.map((s) => (
                        <label
                          key={s.id}
                          className="flex cursor-pointer items-center gap-2 px-1 py-1 text-[12.5px]"
                        >
                          <input
                            type="checkbox"
                            checked={patStoreIds.includes(s.id)}
                            onChange={() =>
                              setPatStoreIds((prev) =>
                                prev.includes(s.id)
                                  ? prev.filter((id) => id !== s.id)
                                  : [...prev, s.id]
                              )
                            }
                          />
                          <span>
                            {s.name} ({s.slug})
                          </span>
                        </label>
                      ))
                    )}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <Label>Escopos ({patScopes.length})</Label>
                <div className="grid max-h-36 grid-cols-2 gap-1.5 overflow-y-auto rounded-lg border border-[var(--border-base)] p-2 text-[12px]">
                  {ALL_SCOPES.map((sc) => (
                    <label key={sc} className="flex cursor-pointer items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={patScopes.includes(sc)}
                        onChange={() =>
                          setPatScopes((prev) =>
                            prev.includes(sc)
                              ? prev.filter((item) => item !== sc)
                              : [...prev, sc]
                          )
                        }
                      />
                      <code className="font-mono text-[11px]">{sc}</code>
                    </label>
                  ))}
                </div>
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => setPatDialogOpen(false)}>
                  Cancelar
                </Button>
                <Button
                  loading={createPatMutation.isPending}
                  disabled={
                    patLabel.trim().length < 2 ||
                    patScopes.length === 0 ||
                    (patStoreMode === "selected" && patStoreIds.length === 0)
                  }
                  onClick={() => createPatMutation.mutate()}
                >
                  Gerar Chave
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

export const config = defineRouteConfig({
  label: "Autorizações MCP",
})

export default McpAuthorizationsPage
