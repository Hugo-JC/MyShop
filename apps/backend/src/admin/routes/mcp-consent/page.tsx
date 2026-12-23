import { toast } from "@medusajs/ui"
import { useMutation, useQuery } from "@tanstack/react-query"
import { useEffect, useMemo, useState } from "react"
import { AlertTriangle, Check, ShieldCheck, Store, X } from "../../components/icons"
import { PageHeader } from "../../components/shared/page-header"
import { ResourceCard } from "../../components/shared/resource-card"
import { StatusBadge } from "../../components/shared/status-badge"
import { Button } from "../../components/ui/button"
import { sdk } from "../../lib/client"

const OAUTH_SEARCH_STORAGE_KEY = "_myshop_mcp_oauth_search"

type OAuthConsentParams = {
  client_id: string
  redirect_uri: string
  code_challenge: string
  code_challenge_method: string
  state?: string
  scope?: string
  resource?: string
}

type ConsentPayload = {
  oauth_params?: OAuthConsentParams
  client: {
    client_id: string
    client_name: string
    registration_type: "cimd" | "dcr" | "static"
    logo_uri: string | null
    client_uri: string | null
  }
  resource: string
  scopes: Array<{ key: string; label: string }>
  stores: Array<{
    id: string
    name: string
    slug: string
    status: string
    access_mode: "full" | "read_only" | "disabled"
  }>
}

const PRODUCT_SCOPES = [
  "mcp:read",
  "stores:read",
  "catalog:read",
  "catalog:write",
]

function isSafeRedirect(target: string): boolean {
  try {
    const parsed = new URL(target)
    if (parsed.protocol === "https:") return true
    if (parsed.protocol === "http:") {
      const host = parsed.hostname.toLowerCase()
      return host === "127.0.0.1" || host === "localhost" || host === "[::1]"
    }
    return false
  } catch {
    return false
  }
}

function parseOAuthSearch(search: string): OAuthConsentParams | null {
  if (!search) return null
  const params = new URLSearchParams(search)
  const clientId = params.get("client_id") || ""
  const redirectUri = params.get("redirect_uri") || ""
  const codeChallenge = params.get("code_challenge") || ""
  if (!clientId || !redirectUri || !codeChallenge) {
    return null
  }
  return {
    client_id: clientId,
    redirect_uri: redirectUri,
    code_challenge: codeChallenge,
    code_challenge_method: params.get("code_challenge_method") || "S256",
    state: params.get("state") || undefined,
    scope: params.get("scope") || undefined,
    resource: params.get("resource") || undefined,
  }
}

function clearSavedOAuthSearch() {
  try {
    sessionStorage.removeItem(OAUTH_SEARCH_STORAGE_KEY)
  } catch {
    // ignore storage errors
  }
}

const McpConsentPage = () => {
  const oauthParams = useMemo<OAuthConsentParams | null>(() => {
    if (typeof window === "undefined") return null
    const fromUrl = parseOAuthSearch(window.location.search)
    if (fromUrl) {
      try {
        sessionStorage.setItem(OAUTH_SEARCH_STORAGE_KEY, window.location.search)
      } catch {
        // ignore storage errors
      }
      return fromUrl
    }
    try {
      const saved = sessionStorage.getItem(OAUTH_SEARCH_STORAGE_KEY) || ""
      const fromStorage = parseOAuthSearch(saved)
      if (fromStorage) {
        return fromStorage
      }
    } catch {
      // ignore storage errors
    }
    return null
  }, [])

  useEffect(() => {
    if (typeof window === "undefined" || !oauthParams) return
    if (!window.location.search.includes("client_id=")) {
      const qs = new URLSearchParams()
      qs.set("client_id", oauthParams.client_id)
      qs.set("redirect_uri", oauthParams.redirect_uri)
      qs.set("code_challenge", oauthParams.code_challenge)
      qs.set("code_challenge_method", oauthParams.code_challenge_method)
      if (oauthParams.state) qs.set("state", oauthParams.state)
      if (oauthParams.scope) qs.set("scope", oauthParams.scope)
      if (oauthParams.resource) qs.set("resource", oauthParams.resource)
      window.history.replaceState(null, "", `${window.location.pathname}?${qs.toString()}`)
    }
  }, [oauthParams])

  const [selectedStoreIds, setSelectedStoreIds] = useState<string[]>([])
  const [selectedScopes, setSelectedScopes] = useState<string[]>([])
  const [scopeProfile, setScopeProfile] = useState<"products" | "all" | "custom">(
    "products"
  )
  const [scopeSelectionInitialized, setScopeSelectionInitialized] = useState(false)
  const [redirectState, setRedirectState] = useState<{
    url: string
    clientName: string
    decision: "approve" | "deny"
  } | null>(null)

  // Always call the consent endpoint even when URL/sessionStorage are empty
  // so the signed HttpOnly cookie set by /oauth/authorize can recover the flow.
  const consentQuery = useQuery({
    queryKey: [
      "mcp",
      "oauth-consent",
      oauthParams?.client_id || "cookie",
      oauthParams?.code_challenge || "cookie",
    ],
    retry: false,
    queryFn: () => {
      const qs = new URLSearchParams()
      if (oauthParams) {
        qs.set("client_id", oauthParams.client_id)
        qs.set("redirect_uri", oauthParams.redirect_uri)
        qs.set("code_challenge", oauthParams.code_challenge)
        qs.set("code_challenge_method", oauthParams.code_challenge_method)
        if (oauthParams.state) qs.set("state", oauthParams.state)
        if (oauthParams.scope) qs.set("scope", oauthParams.scope)
        if (oauthParams.resource) qs.set("resource", oauthParams.resource)
      }
      const query = qs.toString()
      return sdk.client.fetch<ConsentPayload>(
        query
          ? `/admin/mystore/mcp/oauth/consent?${query}`
          : "/admin/mystore/mcp/oauth/consent"
      )
    },
  })

  useEffect(() => {
    const stores = consentQuery.data?.stores
    if (stores && stores.length > 0 && selectedStoreIds.length === 0) {
      setSelectedStoreIds(stores.map((s) => s.id))
    }
  }, [consentQuery.data?.stores, selectedStoreIds.length])

  useEffect(() => {
    const availableScopes = consentQuery.data?.scopes
    if (!availableScopes || scopeSelectionInitialized) return
    const productScopes = PRODUCT_SCOPES.filter((scope) =>
      availableScopes.some((available) => available.key === scope)
    )
    setSelectedScopes(productScopes.length ? productScopes : availableScopes.map(({ key }) => key))
    setScopeSelectionInitialized(true)
  }, [consentQuery.data?.scopes, scopeSelectionInitialized])

  const activeOAuthParams = consentQuery.data?.oauth_params || oauthParams

  const setProfile = (profile: "products" | "all") => {
    const availableScopes = consentQuery.data?.scopes ?? []
    setScopeProfile(profile)
    setSelectedScopes(
      profile === "all"
        ? availableScopes.map(({ key }) => key)
        : availableScopes
            .filter(({ key }) => PRODUCT_SCOPES.includes(key))
            .map(({ key }) => key)
    )
  }

  const decideMutation = useMutation({
    mutationFn: (decision: "approve" | "deny") =>
      sdk.client.fetch<{ redirect_to: string; client_name?: string }>(
        "/admin/mystore/mcp/oauth/consent",
        {
          method: "POST",
          body: {
            ...(activeOAuthParams || {}),
            decision,
            allowed_store_ids: decision === "approve" ? selectedStoreIds : [],
            ...(decision === "approve" ? { allowed_scopes: selectedScopes } : {}),
          },
        }
      ),
    onSuccess: (data, decision) => {
      clearSavedOAuthSearch()
      if (isSafeRedirect(data.redirect_to)) {
        setRedirectState({
          url: data.redirect_to,
          clientName:
            data.client_name ||
            consentQuery.data?.client.client_name ||
            "cliente MCP",
          decision,
        })
        // Replace history entry so navigating back cannot re-submit an expired code.
        window.location.replace(data.redirect_to)
      } else {
        toast.error("URL de retorno invalido.")
      }
    },
    onError: (err: Error) => {
      toast.error(err.message || "Nao foi possivel concluir a autorizacao.")
    },
  })

  const missingParams =
    !consentQuery.isLoading && !consentQuery.data && !oauthParams

  return (
    <div className="mx-auto max-w-2xl space-y-6 py-6">
      <PageHeader
        title="Autorizar Ligação MCP"
        subtitle="Confirme quais lojas e permissões este agente de IA poderá utilizar em seu nome."
        icon={<ShieldCheck className="h-4 w-4" />}
      />

      {redirectState ? (
        <ResourceCard
          title={
            redirectState.decision === "approve"
              ? "Autorização concluída"
              : "Ligação cancelada"
          }
        >
          <div className="space-y-4 text-[13.5px] text-[var(--fg-base)]">
            <p>
              {redirectState.decision === "approve"
                ? `A redirecionar imediatamente para ${redirectState.clientName} para concluir a ligação MCP.`
                : `A regressar para ${redirectState.clientName} com o cancelamento.`}
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <Button onClick={() => window.location.replace(redirectState.url)}>
                <Check size={14} />
                Voltar a {redirectState.clientName}
              </Button>
            </div>
            <p className="text-[12px] text-[var(--fg-muted)]">
              Se o navegador não abrir automaticamente o aplicativo cliente,
              clica no botão acima. Depois que o aplicativo confirmar a ligação,
              podes fechar este separador.
            </p>
          </div>
        </ResourceCard>
      ) : consentQuery.isLoading ? (
        <ResourceCard>
          <p className="text-[13.5px] text-[var(--fg-muted)]">
            A validar cliente OAuth e lojas autorizadas...
          </p>
        </ResourceCard>
      ) : missingParams ? (
        <ResourceCard title="Pedido OAuth incompleto ou expirado">
          <div className="flex items-start gap-2.5 text-[13.5px] text-amber-800">
            <AlertTriangle size={18} className="mt-0.5 shrink-0" />
            <p>
              Faltam parâmetros obrigatórios (<code>client_id</code>,{" "}
              <code>redirect_uri</code> ou <code>code_challenge</code>) ou a
              sessão de autorização expirou (10 min). Inicie novamente a ligação
              diretamente a partir do ChatGPT, Claude, GitHub Copilot ou do seu
              cliente MCP.
            </p>
          </div>
        </ResourceCard>
      ) : consentQuery.isError || !consentQuery.data ? (
        <ResourceCard title="Não foi possível validar o cliente">
          <p className="text-[13.5px] text-red-600">
            {(consentQuery.error as Error | null)?.message ||
              "Cliente OAuth inválido, bloqueado ou redirect_uri não autorizado."}
          </p>
        </ResourceCard>
      ) : (
        <div className="space-y-4">
          <ResourceCard
            title={consentQuery.data.client.client_name}
            description={`ID do cliente: ${consentQuery.data.client.client_id}`}
          >
            <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
              <StatusBadge tone="blue">
                {consentQuery.data.client.registration_type.toUpperCase()}
              </StatusBadge>
              <StatusBadge tone="green">PKCE S256</StatusBadge>
              <code className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-[11.5px] text-[var(--fg-subtle)]">
                {consentQuery.data.resource}
              </code>
            </div>
          </ResourceCard>

          <ResourceCard
            title="Lojas que o agente poderá aceder"
            description="Apenas lojas ativas em Definições -> Autorizações MCP aparecem abaixo. Pode remover qualquer loja depois com um clique."
          >
            {consentQuery.data.stores.length === 0 ? (
              <div className="flex items-start gap-2.5 text-[13.5px] text-amber-800">
                <AlertTriangle size={18} className="mt-0.5 shrink-0" />
                <p>
                  Nenhuma loja está ativada para MCP neste momento. Ative pelo menos uma loja em{" "}
                  <strong>Definições → Autorizações MCP</strong> e tente novamente.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {consentQuery.data.stores.map((store) => {
                  const checked = selectedStoreIds.includes(store.id)
                  return (
                    <label
                      key={store.id}
                      className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-[var(--border-base)] px-3 py-2.5 text-[13px] hover:bg-[var(--bg-subtle)]"
                    >
                      <div className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedStoreIds((prev) =>
                              prev.includes(store.id)
                                ? prev.filter((id) => id !== store.id)
                                : [...prev, store.id]
                            )
                          }
                        />
                        <Store size={15} className="text-[var(--fg-muted)]" />
                        <span className="font-medium text-[var(--fg-base)]">
                          {store.name}
                        </span>
                        <code className="font-mono text-[11.5px] text-[var(--fg-muted)]">
                          {store.slug}
                        </code>
                      </div>
                      <StatusBadge tone={store.access_mode === "full" ? "green" : "blue"}>
                        {store.access_mode === "full" ? "Total (com limites)" : "Leitura"}
                      </StatusBadge>
                    </label>
                  )
                })}
              </div>
            )}
          </ResourceCard>

          <ResourceCard
            title="Permissões solicitadas"
            description="Escolhe o acesso necessário. O perfil de catálogo permite consultar e gerir produtos; ações sensíveis continuam protegidas por confirmação humana."
          >
            <div className="mb-3 flex flex-wrap gap-2">
              <button
                type="button"
                aria-pressed={scopeProfile === "products"}
                onClick={() => setProfile("products")}
                className={`rounded-lg border px-3 py-2 text-left text-[12.5px] ${
                  scopeProfile === "products"
                    ? "border-[var(--fg-interactive)] bg-[var(--myshop-surface-tonal)] text-[var(--myshop-text-strong)]"
                    : "border-[var(--border-base)] text-[var(--fg-subtle)]"
                }`}
              >
                <span className="block font-semibold">Produtos e catálogo</span>
                <span>Consultar loja, produtos e gerir o catálogo</span>
              </button>
              <button
                type="button"
                aria-pressed={scopeProfile === "all"}
                onClick={() => setProfile("all")}
                className={`rounded-lg border px-3 py-2 text-left text-[12.5px] ${
                  scopeProfile === "all"
                    ? "border-[var(--fg-interactive)] bg-[var(--myshop-surface-tonal)] text-[var(--myshop-text-strong)]"
                    : "border-[var(--border-base)] text-[var(--fg-subtle)]"
                }`}
              >
                <span className="block font-semibold">Todas as permissões pedidas</span>
                <span>Inclui encomendas, temas e outras áreas disponíveis</span>
              </button>
            </div>
            <p className="mb-3 text-[12px] leading-5 text-[var(--fg-muted)]">
              Podes personalizar a seleção abaixo. Só serão concedidas permissões
              pedidas pelo cliente; o MyShop nunca amplia uma autorização existente
              sem novo consentimento.
            </p>
            <ul className="space-y-2 text-[13px]">
              {consentQuery.data.scopes.map((scope) => {
                const checked = selectedScopes.includes(scope.key)
                return (
                  <li key={scope.key}>
                    <label className="flex cursor-pointer items-start gap-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {
                          setScopeProfile("custom")
                          setSelectedScopes((previous) =>
                            checked
                              ? previous.filter((key) => key !== scope.key)
                              : [...previous, scope.key]
                          )
                        }}
                      />
                      <span>
                        <span className="text-[var(--fg-base)]">{scope.label}</span>{" "}
                        <code className="font-mono text-[11px] text-[var(--fg-muted)]">
                          ({scope.key})
                        </code>
                      </span>
                    </label>
                  </li>
                )
              })}
            </ul>
            {!PRODUCT_SCOPES.every((required) =>
              consentQuery.data.scopes.some(({ key }) => key === required)
            ) && (
              <div className="mt-3 flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-[12px] leading-5 text-amber-900">
                <AlertTriangle size={15} className="mt-0.5 shrink-0" />
                <p>
                  Este cliente não pediu todas as permissões para gerir produtos.
                  O MyShop não pode acrescentá-las por conta própria. Cancela e
                  inicia novamente a ligação no cliente para pedir permissões
                  atualizadas.
                </p>
              </div>
            )}
          </ResourceCard>

          <div className="flex items-center justify-end gap-3">
            <Button
              variant="outline"
              loading={decideMutation.isPending}
              onClick={() => decideMutation.mutate("deny")}
            >
              <X size={14} />
              Cancelar
            </Button>
            <Button
              loading={decideMutation.isPending}
              disabled={selectedStoreIds.length === 0 || selectedScopes.length === 0}
              onClick={() => decideMutation.mutate("approve")}
            >
              <Check size={14} />
              Autorizar Ligação
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

export default McpConsentPage
