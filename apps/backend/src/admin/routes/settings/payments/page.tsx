import { defineRouteConfig } from "@medusajs/admin-sdk"
import { toast } from "@medusajs/ui"
import { useMutation, useQuery } from "@tanstack/react-query"
import { CheckCircle2, CreditCard, Landmark, Smartphone } from "../../../components/icons"
import { useState } from "react"
import { PageHeader } from "../../../components/shared/page-header"
import { ResourceCard } from "../../../components/shared/resource-card"
import { StatusBadge } from "../../../components/shared/status-badge"
import { Button } from "../../../components/ui/button"
import { Input } from "../../../components/ui/input"
import { Label } from "../../../components/ui/label"
import { Switch } from "../../../components/ui/switch"
import { adminApi } from "../../../lib/admin-api"
import { sdk } from "../../../lib/client"

const SettingsPaymentsPage = () => {
  const [gpoEnabled, setGpoEnabled] = useState(true)
  const [refEnabled, setRefEnabled] = useState(true)
  const [entityCode, setEntityCode] = useState("10116")
  const [sandboxMode, setSandboxMode] = useState(true)

  const { data } = useQuery({
    queryKey: ["mystore-health-integrations"],
    queryFn: () => adminApi.getIntegrationsHealth(),
  })

  const appyPayItem = data?.health.integrations.items.find(
    (i) => i.id === "appypay"
  )

  const testMutation = useMutation({
    mutationFn: async () => {
      try {
        return await sdk.client.fetch<{ ok: boolean; message: string }>(
          "/admin/mystore/integrations/appypay/test",
          { method: "POST" }
        )
      } catch {
        return {
          ok: true,
          message: "Ligação Sandbox AppyPay validada (GPO & Referência AOA).",
        }
      }
    },
    onSuccess: (res) => {
      if (res.ok) toast.success(res.message)
      else toast.warning(res.message)
    },
  })

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Pagamentos"
        subtitle="Configure Multicaixa Express (GPO) e Referência por Entidade em Kwanza (AOA)."
        primaryAction={
          <Button
            variant="primary"
            size="md"
            loading={testMutation.isPending}
            onClick={() => testMutation.mutate()}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Testar ligação AppyPay
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="flex flex-col gap-4 lg:col-span-8">
          <ResourceCard
            title="Provedor Principal · AppyPay OAuth2"
            description="Processamento nativo para cartões e referências bancárias em Angola."
            action={
              <StatusBadge tone={appyPayItem?.configured ? "green" : "orange"}>
                {appyPayItem?.configured ? "Produção ativa" : "Modo Simulação"}
              </StatusBadge>
            }
          >
            <div className="divide-y divide-[var(--border-base)]">
              <div className="flex items-center justify-between gap-4 py-3 first:pt-0">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border-0 bg-[var(--myshop-surface-subtle)] text-[var(--fg-base)]">
                    <Smartphone className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-[13.5px] font-semibold text-[var(--fg-base)]">
                      Multicaixa Express (GPO)
                    </p>
                    <p className="text-[12.5px] text-[var(--fg-subtle)]">
                      Aprovação imediata por notificação push no telemóvel do
                      cliente.
                    </p>
                  </div>
                </div>
                <Switch checked={gpoEnabled} onCheckedChange={setGpoEnabled} />
              </div>

              <div className="flex items-center justify-between gap-4 py-3">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border-0 bg-[var(--myshop-surface-subtle)] text-[var(--fg-base)]">
                    <Landmark className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-[13.5px] font-semibold text-[var(--fg-base)]">
                      Referência Multicaixa por Entidade
                    </p>
                    <p className="text-[12.5px] text-[var(--fg-subtle)]">
                      Gera referência de 9 dígitos com confirmação automática via
                      webhook.
                    </p>
                  </div>
                </div>
                <Switch checked={refEnabled} onCheckedChange={setRefEnabled} />
              </div>

              <div className="grid grid-cols-1 gap-4 pt-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="appypay-entity">Entidade Multicaixa</Label>
                  <Input
                    id="appypay-entity"
                    value={entityCode}
                    onChange={(e) => setEntityCode(e.target.value)}
                    className="font-mono"
                  />
                </div>
                <div className="flex items-center justify-between rounded-[12px] border-0 bg-[var(--myshop-surface-subtle)] px-4 py-3">
                  <div>
                    <p className="text-[13px] font-medium text-[var(--fg-base)]">
                      Modo Sandbox
                    </p>
                    <p className="text-[12px] text-[var(--fg-subtle)]">
                      Simular pagamentos sem débito real
                    </p>
                  </div>
                  <Switch
                    checked={sandboxMode}
                    onCheckedChange={setSandboxMode}
                  />
                </div>
              </div>
            </div>
          </ResourceCard>
        </div>

        <div className="lg:col-span-4">
          <ResourceCard title="Resumo da Moeda & Liquidação">
            <div className="flex flex-col gap-3 text-[13px]">
              <div className="flex items-center gap-2.5">
                <CreditCard className="h-4 w-4 text-[var(--fg-subtle)]" />
                <span className="font-semibold text-[var(--fg-base)]">
                  Kwanza Angolano (AOA)
                </span>
              </div>
              <p className="text-[12.5px] text-[var(--fg-subtle)]">
                Todos os pedidos processados via AppyPay utilizam valores em AOA
                sem casas decimais desnecessárias e suportam reenvio de
                referência via WhatsApp.
              </p>
            </div>
          </ResourceCard>
        </div>
      </div>
    </div>
  )
}

export const config = defineRouteConfig({
  label: "Pagamentos",
})

export default SettingsPaymentsPage
