import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ArrowUpRightOnBox, CreditCard } from "@medusajs/icons"
import {
  Badge,
  Button,
  Container,
  Heading,
  StatusBadge,
  Table,
  Text,
  toast,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { sdk } from "../../../lib/client"

type IntegrationItem = {
  id:
    | "appypay"
    | "whatsapp"
    | "resend"
    | "s3_storage"
    | "meilisearch"
    | "redis_infra"
  name: string
  category: "payment" | "notification" | "storage" | "search" | "infrastructure"
  configured: boolean
  mode: "live" | "sandbox" | "fallback"
  summary: string
  requiredEnvVars: string[]
}

type IntegrationsHealthResponse = {
  cache: {
    provider: "redis" | "memory"
    memoryEntries: number
    hits?: number
    misses?: number
    hitRate?: number
  }
  rate_limit: {
    backend: "redis" | "memory"
    activeBuckets: number
    totalRequestsTracked: number
  }
  queue: {
    driver: "bullmq-redis" | "in-process"
    queues: {
      name: string
      waiting: number
      active: number
      completed: number
      failed: number
    }[]
  }
  integrations: {
    checkedAt: string
    items: IntegrationItem[]
  }
}

const CATEGORY_LABELS: Record<IntegrationItem["category"], string> = {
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
    queryFn: () =>
      sdk.client.fetch<IntegrationsHealthResponse>("/admin/mystore/health"),
    refetchInterval: 30_000,
  })

  const testAppyPayMutation = useMutation({
    mutationFn: () =>
      sdk.client.fetch<{ ok: boolean; mode: string; message: string }>(
        "/admin/mystore/integrations/appypay/test",
        { method: "POST" }
      ),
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
    mutationFn: () =>
      sdk.client.fetch<{
        ok: boolean
        indexed_products: number
        catalog_version: number
      }>("/admin/mystore/integrations/search/reindex", {
        method: "POST",
      }),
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

  const items = data?.integrations?.items ?? []
  const configuredCount = items.filter((item) => item.configured).length

  return (
    <div className="flex flex-col gap-y-3">
      <Container className="divide-y p-0">
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div>
            <Heading level="h1">Integrações &amp; Infraestrutura</Heading>
            <Text size="small" className="text-ui-fg-subtle">
              AppyPay (Multicaixa Express e Referência), WhatsApp, Resend,
              Backblaze B2, pesquisa AOA e Redis.
            </Text>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="small"
              variant="secondary"
              isLoading={testAppyPayMutation.isPending}
              onClick={() => testAppyPayMutation.mutate()}
            >
              Testar AppyPay OAuth2
            </Button>
            <Button
              size="small"
              variant="primary"
              isLoading={reindexMutation.isPending}
              onClick={() => reindexMutation.mutate()}
            >
              Reindexar Catálogo (AOA)
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 divide-y divide-ui-border-base sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="px-6 py-4">
            <Text size="xsmall" className="text-ui-fg-muted">
              Módulos Configurados
            </Text>
            <Text className="mt-1 text-xl font-medium tabular-nums">
              {isLoading ? "—" : `${configuredCount} / ${items.length || 6}`}
            </Text>
          </div>
          <div className="px-6 py-4">
            <Text size="xsmall" className="text-ui-fg-muted">
              Cache &amp; Rate-Limit
            </Text>
            <Text className="mt-1 text-xl font-medium">
              {data?.cache.provider === "redis"
                ? "Redis Cluster"
                : "Memória Local"}
            </Text>
          </div>
          <div className="px-6 py-4">
            <Text size="xsmall" className="text-ui-fg-muted">
              Motor de Filas &amp; Eventos
            </Text>
            <Text className="mt-1 text-xl font-medium">
              {data?.queue.driver === "bullmq-redis"
                ? "BullMQ + Redis"
                : "In-Process Dev"}
            </Text>
          </div>
        </div>
      </Container>

      <Container className="divide-y p-0">
        <div className="px-6 py-4">
          <Heading level="h2">Estado dos Conectores</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Verificação em tempo real das variáveis de ambiente e serviços
            externos ativos no backend.
          </Text>
        </div>

        {isLoading ? (
          <div className="px-6 py-6">
            <Text size="small" className="text-ui-fg-subtle">
              A verificar estado das integrações...
            </Text>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <Table.Header>
                <Table.Row>
                  <Table.HeaderCell>Serviço</Table.HeaderCell>
                  <Table.HeaderCell>Categoria</Table.HeaderCell>
                  <Table.HeaderCell>Estado</Table.HeaderCell>
                  <Table.HeaderCell>Variáveis de Ambiente</Table.HeaderCell>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {items.map((item) => (
                  <Table.Row key={item.id}>
                    <Table.Cell className="max-w-md py-3">
                      <div className="flex flex-col gap-0.5">
                        <span className="txt-compact-small-plus text-ui-fg-base">
                          {item.name}
                        </span>
                        <span className="txt-compact-xsmall text-ui-fg-subtle">
                          {item.summary}
                        </span>
                      </div>
                    </Table.Cell>
                    <Table.Cell>
                      <Badge size="2xsmall" color="grey">
                        {CATEGORY_LABELS[item.category]}
                      </Badge>
                    </Table.Cell>
                    <Table.Cell>
                      <StatusBadge
                        color={
                          item.configured
                            ? "green"
                            : item.mode === "sandbox"
                              ? "orange"
                              : "grey"
                        }
                      >
                        {item.configured
                          ? "Configurado"
                          : item.mode === "sandbox"
                            ? "Modo Simulação"
                            : "Fallback Local"}
                      </StatusBadge>
                    </Table.Cell>
                    <Table.Cell>
                      <div className="flex flex-wrap gap-1 py-1">
                        {item.requiredEnvVars.map((envVar) => (
                          <code
                            key={envVar}
                            className="bg-ui-bg-subtle border-ui-border-base text-ui-fg-base rounded border px-1.5 py-0.5 font-mono text-[11px]"
                          >
                            {envVar}
                          </code>
                        ))}
                      </div>
                    </Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
          </div>
        )}
      </Container>

      <Container className="p-0">
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="bg-ui-bg-subtle border-ui-border-base text-ui-fg-subtle flex h-9 w-9 items-center justify-center rounded-md border">
              <CreditCard />
            </div>
            <div>
              <Text size="small" weight="plus">
                Recebimento em Kwanza (AOA) com AppyPay
              </Text>
              <Text size="xsmall" className="text-ui-fg-subtle">
                Para processar pagamentos reais no Multicaixa Express e por
                Referência, vincule uma aplicação ativa na AppyPay.
              </Text>
            </div>
          </div>

          <a
            href="https://www.appypay.co.ao/"
            target="_blank"
            rel="noreferrer"
          >
            <Button size="small" variant="secondary">
              Portal AppyPay
              <ArrowUpRightOnBox />
            </Button>
          </a>
        </div>
      </Container>
    </div>
  )
}

export const config = defineRouteConfig({
  label: "Integrações & Infra",
})

export default SettingsIntegrationsPage
