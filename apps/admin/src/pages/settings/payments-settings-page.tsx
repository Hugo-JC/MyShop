import { useMutation } from "@tanstack/react-query"
import { CheckCircle2, CreditCard } from "lucide-react"
import { toast } from "sonner"
import { ResourceCard } from "@/components/shared/resource-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { Button } from "@/components/ui/button"
import { adminApi } from "@/lib/sdk"

export function PaymentsSettingsPage() {
  const testMutation = useMutation({
    mutationFn: () => adminApi.testAppyPay(),
    onSuccess: (res) => {
      if (res.ok) toast.success(res.message)
      else toast.error(res.message)
    },
    onError: () => toast.error("Falha ao contactar o gateway AppyPay."),
  })

  return (
    <div className="space-y-5">
      <ResourceCard
        title="AppyPay Angola (Multicaixa Express & Referência)"
        description="Gateway principal para pagamentos em Kwanzas (AOA)."
        headerAction={<StatusBadge status="active" label="Configurado" />}
        footer={
          <div className="flex items-center justify-between">
            <span>Valide as credenciais OAuth e a entidade EMIS em tempo real.</span>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={testMutation.isPending}
              onClick={() => testMutation.mutate()}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {testMutation.isPending ? "A testar..." : "Testar ligação AppyPay"}
            </Button>
          </div>
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-[13px]">
          <div className="rounded-lg border border-border-subtle p-3">
            <p className="font-medium text-fg-base">Multicaixa Express (GPO)</p>
            <p className="mt-0.5 text-[12px] text-fg-subtle">
              Confirmação imediata via telemóvel do cliente.
            </p>
          </div>
          <div className="rounded-lg border border-border-subtle p-3">
            <p className="font-medium text-fg-base">Pagamento por Referência</p>
            <p className="mt-0.5 text-[12px] text-fg-subtle">
              Geração de entidade e referência para ATM e Internet Banking.
            </p>
          </div>
        </div>
      </ResourceCard>

      <ResourceCard
        title="Pagamentos Internacionais"
        description="Cartões Visa e Mastercard em EUR ou USD para regiões internacionais."
        headerAction={<StatusBadge status="draft" label="Opcional" />}
      >
        <div className="flex items-center gap-3 text-[13px] text-fg-subtle">
          <CreditCard className="h-4 w-4 shrink-0" />
          <span>
            Configure a chave `STRIPE_API_KEY` no servidor Medusa para ativar pagamentos internacionais.
          </span>
        </div>
      </ResourceCard>
    </div>
  )
}
