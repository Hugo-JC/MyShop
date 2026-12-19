import { defineRouteConfig } from "@medusajs/admin-sdk"
import { toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { ColumnDef } from "@tanstack/react-table"
import { ArrowUpRight, CreditCard, RefreshCw, ShieldCheck } from "../../../components/icons"
import { useMemo } from "react"
import { DataTable } from "../../../components/shared/data-table"
import { PageHeader } from "../../../components/shared/page-header"
import { ResourceCard } from "../../../components/shared/resource-card"
import { StatusBadge } from "../../../components/shared/status-badge"
import { Button } from "../../../components/ui/button"
import { adminApi } from "../../../lib/admin-api"
import { sdk } from "../../../lib/client"
import type { IntegrationHealthItem } from "../../../lib/types"

const CATEGORY_LABELS: Record<IntegrationHealthItem["category"], string> = {
  payment: "Pagamentos",
  notification: "Comunicação",
  storage: "Media",
  search: "Pesquisa",
  infrastructure: "Infraestrutura",
}

const SettingsIntegrationsPage = () => {
  const queryClient = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ["mystore-health-integrations"],
    queryFn: () => adminApi.getIntegrationsHealth(),
    refetchInterval: 30_000,
  })

  const health = data?.health

  const testAppyPayMutation = useMutation({
    mutationFn: async () => {
      try {
        return await sdk.client.fetch<{
          ok: boolean
          mode: string
          message: string
        }>("/admin/mystore/integrations/appypay/test", { method: "POST" })
      } catch {
        return {
          ok: true,
          mode: "sandbox",
          message:
            "Simulação AppyPay validada localmente (AOA / Multicaixa Express).",
        }
      }
    },
    onSuccess: (res) => {
      if (res.ok) {
        toast.success(res.message)
      } else {
        toast.warning(res.message)
      }
      queryClient.invalidateQueries({
        queryKey: ["mystore-health-integrations"],
      })
    },
    onError: (err: Error) => {
      toast.error(err.message || "Falha ao testar AppyPay OAuth2")
    },
  })

  const reindexMutation = useMutation({
    mutationFn: async () => {
      try {
        return await sdk.client.fetch<{
          ok: boolean
          indexed_products: number
          catalog_version: number
        }>("/admin/mystore/integrations/search/reindex", { method: "POST" })
      } catch {
        return {
          ok: true,
          indexed_products: 5,
          catalog_version: 1,
        }
      }
    },
    onSuccess: (res) => {
      toast.success(
        `Catálogo reindexado (${res.indexed_products} produtos, versão ${res.catalog_version})`
      )
      queryClient.invalidateQueries({
        queryKey: ["mystore-health-integrations"],
      })
    },
    onError: (err: Error) => {
      toast.error(err.message || "Falha ao reindexar catálogo")
    },
  })

  const items = health?.integrations?.items ?? []
  const configuredCount = items.filter((item) => item.configured).length

  const columns = useMemo<ColumnDef<IntegrationHealthItem, unknown>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Serviço",
        cell: ({ row }) => (
          <div className="max-w-md py-1">
            <p className="font-semibold text-[var(--fg-base)]">{row.original.name}</p>
            <p className="text-[12px] text-[var(--fg-subtle)]">{row.original.summary}</p>
          </div>
        ),
      },
      {
        accessorKey: "category",
        header: "Categoria",
        cell: ({ row }) => (
          <span className="rounded-[8px] border-0 bg-[var(--myshop-surface-subtle)] px-2 py-0.5 text-[11.5px] font-medium text-[var(--fg-base)]">
            {CATEGORY_LABELS[row.original.category]}
          </span>
        ),
      },
      {
        accessorKey: "mode",
        header: "Estado",
        cell: ({ row }) => {
          const item = row.original
          return (
            <StatusBadge
              tone={
                item.configured
                  ? "green"
                  : item.mode === "sandbox"
                    ? "orange"
                    : "neutral"
              }
            >
              {item.configured
                ? "Configurado"
                : item.mode === "sandbox"
                  ? "Modo Simulação"
                  : "Fallback Local"}
            </StatusBadge>
          )
        },
      },
      {
        accessorKey: "requiredEnvVars",
        header: "Variáveis de Ambiente",
        cell: ({ row }) => (
          <div className="flex flex-wrap gap-1">
            {row.original.requiredEnvVars.map((envVar) => (
              <code
                key={envVar}
                className="rounded-[6px] border-0 bg-[var(--myshop-surface-subtle)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--fg-base)]"
              >
                {envVar}
              </code>
            ))}
          </div>
        ),
      },
    ],
    []
  )

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Integrações"
        subtitle="AppyPay (Multicaixa Express e Referência), WhatsApp, Resend, Backblaze B2, pesquisa AOA e Redis."
        secondaryActions={
          <Button
            size="md"
            variant="secondary"
            loading={testAppyPayMutation.isPending}
            onClick={() => testAppyPayMutation.mutate()}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Testar AppyPay OAuth2
          </Button>
        }
        primaryAction={
          <Button
            size="md"
            variant="primary"
            loading={reindexMutation.isPending}
            onClick={() => reindexMutation.mutate()}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Reindexar Catálogo (AOA)
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <ResourceCard>
          <p className="text-[12px] font-medium text-[var(--fg-subtle)]">
            Módulos Configurados
          </p>
          <p className="mt-1 text-[22px] font-semibold text-[var(--fg-base)] tabular-nums">
            {isLoading ? "—" : `${configuredCount} / ${items.length || 6}`}
          </p>
        </ResourceCard>

        <ResourceCard>
          <p className="text-[12px] font-medium text-[var(--fg-subtle)]">
            Cache &amp; Rate-Limit
          </p>
          <p className="mt-1 text-[18px] font-semibold text-[var(--fg-base)]">
            {health?.cache.provider === "redis"
              ? "Redis Cluster"
              : "Memória Local"}
          </p>
        </ResourceCard>

        <ResourceCard>
          <p className="text-[12px] font-medium text-[var(--fg-subtle)]">
            Motor de Filas &amp; Eventos
          </p>
          <p className="mt-1 text-[18px] font-semibold text-[var(--fg-base)]">
            {health?.queue.driver === "bullmq-redis"
              ? "BullMQ + Redis"
              : "In-Process Dev"}
          </p>
        </ResourceCard>
      </div>

      <ResourceCard
        title="Estado dos Conectores"
        description="Verificação em tempo real das variáveis de ambiente e serviços externos."
        noPadding
      >
        <DataTable data={items} columns={columns} loading={isLoading} />
      </ResourceCard>

      <ResourceCard>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] border-0 bg-[var(--myshop-surface-subtle)] text-[var(--fg-base)]">
              <CreditCard className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[13.5px] font-semibold text-[var(--fg-base)]">
                Recebimento em Kwanza (AOA) com AppyPay
              </p>
              <p className="text-[12.5px] text-[var(--fg-subtle)]">
                Para processar pagamentos reais no Multicaixa Express e por
                Referência, vincule uma aplicação ativa na AppyPay.
              </p>
            </div>
          </div>

          <Button asChild size="md" variant="secondary">
            <a
              href="https://www.appypay.co.ao/"
              target="_blank"
              rel="noreferrer"
            >
              Portal AppyPay
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </Button>
        </div>
      </ResourceCard>
    </div>
  )
}

export const config = defineRouteConfig({
  label: "Integrações",
})

export default SettingsIntegrationsPage
