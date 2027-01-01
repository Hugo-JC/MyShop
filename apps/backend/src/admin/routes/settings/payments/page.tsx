import { defineRouteConfig } from "@medusajs/admin-sdk"
import { toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import {
  CheckCircle2,
  Mail,
  MessageCircle,
  Save,
  ShieldCheck,
} from "../../../components/icons"
import { PageHeader } from "../../../components/shared/page-header"
import { ResourceCard } from "../../../components/shared/resource-card"
import { StatusBadge } from "../../../components/shared/status-badge"
import { Button } from "../../../components/ui/button"
import { Input } from "../../../components/ui/input"
import { Label } from "../../../components/ui/label"
import { Switch } from "../../../components/ui/switch"
import { adminApi } from "../../../lib/admin-api"
import { sdk } from "../../../lib/client"

type StoreWhatsAppConfigResponse = {
  store_id: string
  store_name: string
  whatsapp_phone: string | null
  alert_email: string | null
  checkout_mode: "whatsapp" | "full"
  auto_alert_enabled: boolean
}

const SettingsPaymentsPage = () => {
  const queryClient = useQueryClient()
  const [whatsappPhone, setWhatsappPhone] = useState("")
  const [alertEmail, setAlertEmail] = useState("")
  const [autoAlertEnabled, setAutoAlertEnabled] = useState(true)

  const { data: overviewData } = useQuery({
    queryKey: ["mystore-overview"],
    queryFn: () => adminApi.getOverview(),
  })

  const activeStoreId =
    overviewData?.active_store_id || overviewData?.stores?.[0]?.id || ""

  const { data: healthData } = useQuery({
    queryKey: ["mystore-health-integrations"],
    queryFn: () => adminApi.getIntegrationsHealth(),
  })

  const { data: whatsappConfig } = useQuery({
    queryKey: ["mystore-whatsapp-config", activeStoreId],
    enabled: Boolean(activeStoreId),
    queryFn: () =>
      sdk.client.fetch<StoreWhatsAppConfigResponse>(
        `/admin/mystore/stores/${encodeURIComponent(activeStoreId)}/whatsapp`
      ),
  })

  useEffect(() => {
    if (whatsappConfig) {
      setWhatsappPhone(whatsappConfig.whatsapp_phone || "")
      setAlertEmail(whatsappConfig.alert_email || "")
      setAutoAlertEnabled(whatsappConfig.auto_alert_enabled !== false)
    }
  }, [whatsappConfig])

  const saveMutation = useMutation({
    mutationFn: () =>
      sdk.client.fetch<StoreWhatsAppConfigResponse>(
        `/admin/mystore/stores/${encodeURIComponent(activeStoreId)}/whatsapp`,
        {
          method: "POST",
          body: {
            whatsapp_phone: whatsappPhone.trim(),
            alert_email: alertEmail.trim() || undefined,
            auto_alert_enabled: autoAlertEnabled,
          },
        }
      ),
    onSuccess: (res) => {
      toast.success("Configuração de pedidos via WhatsApp guardada.")
      setWhatsappPhone(res.whatsapp_phone || "")
      setAlertEmail(res.alert_email || "")
      setAutoAlertEnabled(res.auto_alert_enabled)
      queryClient.invalidateQueries({
        queryKey: ["mystore-whatsapp-config", activeStoreId],
      })
    },
    onError: (err: Error) => {
      toast.error(err.message || "Não foi possível guardar o número WhatsApp.")
    },
  })

  const whatsappApiConfigured = Boolean(
    healthData?.health.integrations.items.find((i) => i.id === "whatsapp")
      ?.configured
  )

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Checkout & Pedidos WhatsApp"
        subtitle="O checkout direto está temporariamente desativado enquanto os pedidos entram com mensagem pronta no WhatsApp e seguem o fluxo automático até Entregue e Pago."
        primaryAction={
          <Button
            variant="primary"
            size="md"
            disabled={!activeStoreId}
            loading={saveMutation.isPending}
            onClick={() => saveMutation.mutate()}
          >
            <Save className="h-3.5 w-3.5" />
            Guardar configuração
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="flex flex-col gap-4 lg:col-span-8">
          <ResourceCard
            title="Canal Principal · Comprar pelo WhatsApp"
            description="Defina o número WhatsApp que recebe os pedidos desta loja e o e-mail de alerta para novos registos."
            action={
              <StatusBadge tone={whatsappConfig?.whatsapp_phone ? "green" : "orange"}>
                {whatsappConfig?.whatsapp_phone
                  ? "Número ativo"
                  : "Configuração pendente"}
              </StatusBadge>
            }
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="store-whatsapp-phone">
                  WhatsApp da loja (pedidos)
                </Label>
                <Input
                  id="store-whatsapp-phone"
                  type="tel"
                  placeholder="+244 923 456 789"
                  value={whatsappPhone}
                  onChange={(e) => setWhatsappPhone(e.target.value)}
                  className="font-mono tabular-nums"
                />
                <p className="text-[11.5px] text-[var(--fg-subtle)]">
                  Aceita 9 dígitos angolanos (ex: 923456789) ou formato
                  internacional com indicativo.
                </p>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="store-alert-email">
                  E-mail para alertas de pedido (opcional)
                </Label>
                <Input
                  id="store-alert-email"
                  type="email"
                  placeholder="pedidos@sualoja.ao"
                  value={alertEmail}
                  onChange={(e) => setAlertEmail(e.target.value)}
                />
                <p className="text-[11.5px] text-[var(--fg-subtle)]">
                  Recebe uma cópia imediata quando um novo pedido for registado.
                </p>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between rounded-[12px] bg-[var(--myshop-surface-subtle)] px-4 py-3">
              <div>
                <p className="text-[13px] font-medium text-[var(--fg-base)]">
                  Alertas automáticos de novos pedidos
                </p>
                <p className="text-[12px] text-[var(--fg-subtle)]">
                  Envia notificação instantânea no painel Admin e via API
                  WhatsApp/e-mail assim que o cliente regista um pedido.
                </p>
              </div>
              <Switch
                checked={autoAlertEnabled}
                onCheckedChange={setAutoAlertEnabled}
              />
            </div>
          </ResourceCard>
        </div>

        <div className="flex flex-col gap-4 lg:col-span-4">
          <ResourceCard title="Estado do Fluxo">
            <div className="flex flex-col gap-3 text-[13px]">
              <div className="flex items-center gap-2.5">
                <MessageCircle className="h-4 w-4 text-[#25D366]" />
                <span className="font-semibold text-[var(--fg-base)]">
                  Checkout WhatsApp Ativo
                </span>
              </div>
              <p className="text-[12.5px] text-[var(--fg-subtle)]">
                O cliente preenche os dados básicos de entrega, regista o pedido
                no painel e abre a conversa no WhatsApp com o resumo pronto.
              </p>

              <div className="flex items-center gap-2.5 pt-2">
                <CheckCircle2 className="h-4 w-4 text-[var(--fg-subtle)]" />
                <span className="font-semibold text-[var(--fg-base)]">
                  Conclusão em 1 clique
                </span>
              </div>
              <p className="text-[12.5px] text-[var(--fg-subtle)]">
                No detalhe de cada pedido, use &ldquo;Concluir Pedido (Entregue
                e Pago)&rdquo; para capturar pagamento, registar entrega e fechar
                o pedido automaticamente.
              </p>

              <div className="flex items-center gap-2.5 pt-2">
                {whatsappApiConfigured ? (
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                ) : (
                  <Mail className="h-4 w-4 text-[var(--fg-subtle)]" />
                )}
                <span className="text-[12px] text-[var(--fg-subtle)]">
                  {whatsappApiConfigured
                    ? "Meta WhatsApp Cloud API ativa para alertas diretos."
                    : "Alertas no painel Admin ativos em tempo real (configure WHATSAPP_ACCESS_TOKEN para envio automático pela Meta API)."}
                </span>
              </div>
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
