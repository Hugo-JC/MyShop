import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ArrowUpRightOnBox, CheckCircleSolid, CreditCard } from "@medusajs/icons"
import { Button, Container, Heading, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { sdk } from "../../lib/client"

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

const IntegrationsPage = () => {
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
    <div className="flex flex-col gap-y-6 rounded-2xl bg-[#FAF9F7] p-6">
      <Container className="rounded-3xl border-0 bg-white p-7 shadow-[0_4px_30px_-10px_rgba(24,24,27,0.06)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <Text size="xsmall" className="font-medium text-[#6B7280]">
              Ecossistema Medusa.js &amp; Angola
            </Text>
            <Heading
              level="h1"
              className="mt-1 text-2xl font-semibold tracking-tight text-[#1A1C20]"
            >
              Integrações &amp; Infraestrutura MyShop
            </Heading>
            <Text size="small" className="mt-2 leading-relaxed text-[#5A606D]">
              Pagamentos locais via AppyPay (Multicaixa Express e Referência),
              notificações duplas em WhatsApp Business e Resend, media em S3/R2,
              pesquisa em Kwanza (AOA) e escalabilidade Redis.
            </Text>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="small"
              variant="secondary"
              className="rounded-xl"
              isLoading={testAppyPayMutation.isPending}
              onClick={() => testAppyPayMutation.mutate()}
            >
              Testar AppyPay OAuth2
            </Button>
            <Button
              size="small"
              className="rounded-xl bg-[#1F2937] text-white hover:bg-[#111827]"
              isLoading={reindexMutation.isPending}
              onClick={() => reindexMutation.mutate()}
            >
              Reindexar Catálogo (AOA)
            </Button>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl bg-[#F6F6F4] p-5">
            <Text size="xsmall" className="text-[#6B7280]">
              Módulos Ativos em Produção
            </Text>
            <Text className="mt-1 text-2xl font-semibold tabular-nums text-[#1A1C20]">
              {configuredCount} / {items.length || 6}
            </Text>
          </div>
          <div className="rounded-2xl bg-[#F6F6F4] p-5">
            <Text size="xsmall" className="text-[#6B7280]">
              Cache &amp; Rate-Limit
            </Text>
            <Text className="mt-1 text-2xl font-semibold tabular-nums text-[#1A1C20]">
              {data?.cache.provider === "redis" ? "Redis Cluster" : "Memória Local"}
            </Text>
          </div>
          <div className="rounded-2xl bg-[#F6F6F4] p-5">
            <Text size="xsmall" className="text-[#6B7280]">
              Motor de Filas &amp; Eventos
            </Text>
            <Text className="mt-1 text-2xl font-semibold tabular-nums text-[#1A1C20]">
              {data?.queue.driver === "bullmq-redis"
                ? "BullMQ + Redis"
                : "In-Process Dev"}
            </Text>
          </div>
        </div>
      </Container>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {isLoading ? (
          <Container className="rounded-2xl border-0 bg-white p-6">
            <Text size="small" className="text-[#5A606D]">
              A verificar estado das integrações...
            </Text>
          </Container>
        ) : (
          items.map((item) => (
            <Container
              key={item.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border-0 bg-white p-6 shadow-[0_4px_30px_-10px_rgba(24,24,27,0.06)]"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <Text size="xsmall" className="font-medium text-[#6B7280]">
                      {item.category === "payment"
                        ? "Pagamentos"
                        : item.category === "notification"
                          ? "Comunicação"
                          : item.category === "storage"
                            ? "Media"
                            : item.category === "search"
                              ? "Pesquisa"
                              : "Infraestrutura"}
                    </Text>
                    <Heading
                      level="h2"
                      className="mt-1 text-base font-semibold text-[#1A1C20]"
                    >
                      {item.name}
                    </Heading>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium ${
                      item.configured
                        ? "bg-[#ECFDF5] text-[#059669]"
                        : "bg-[#F6F6F4] text-[#4B5563]"
                    }`}
                  >
                    {item.configured && (
                      <CheckCircleSolid className="h-3.5 w-3.5" />
                    )}
                    {item.configured
                      ? "Configurado"
                      : item.mode === "sandbox"
                        ? "Modo Simulação"
                        : "Fallback Local"}
                  </span>
                </div>

                <Text
                  size="small"
                  className="mt-2.5 leading-relaxed text-[#5A606D]"
                >
                  {item.summary}
                </Text>
              </div>

              <div className="rounded-xl bg-[#F6F6F4] p-3">
                <Text size="xsmall" className="font-medium text-[#6B7280]">
                  Variáveis necessárias no servidor (.env):
                </Text>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {item.requiredEnvVars.map((envVar) => (
                    <code
                      key={envVar}
                      className="rounded-md bg-white px-2 py-0.5 text-[11px] text-[#1A1C20]"
                    >
                      {envVar}
                    </code>
                  ))}
                </div>
              </div>
            </Container>
          ))
        )}
      </div>

      <Container className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-0 bg-white p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F6F6F4] text-[#1A1C20]">
            <CreditCard />
          </div>
          <div>
            <Text size="small" weight="plus" className="text-[#1A1C20]">
              Recebimento em Kwanza (AOA) com AppyPay
            </Text>
            <Text size="xsmall" className="text-[#5A606D]">
              Para processar pagamentos reais no Multicaixa Express e por
              Referência, cada comerciante precisa de uma conta e aplicação
              ativa na AppyPay.
            </Text>
          </div>
        </div>
        <a
          href="https://www.appypay.co.ao/"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#F6F6F4] px-3.5 py-2 text-xs font-medium text-[#1A1C20] transition hover:bg-[#EAEAE6]"
        >
          <span>Portal AppyPay</span>
          <ArrowUpRightOnBox className="h-3.5 w-3.5" />
        </a>
      </Container>
    </div>
  )
}

export const config = defineRouteConfig({
  label: "Integrações",
  icon: CreditCard,
  rank: 4,
})

export default IntegrationsPage
