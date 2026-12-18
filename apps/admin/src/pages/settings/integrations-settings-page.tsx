import { useQuery } from "@tanstack/react-query"
import { Plug } from "lucide-react"
import { ResourceCard } from "@/components/shared/resource-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { adminApi } from "@/lib/sdk"

export function IntegrationsSettingsPage() {
  const { data: integrations = [] } = useQuery({
    queryKey: ["myshop-integrations"],
    queryFn: () => adminApi.listIntegrations(),
  })

  return (
    <ResourceCard
      title="Integrações MyShop"
      description="Estado dos serviços externos ligados ao backend Medusa."
      noPadding
    >
      <div className="divide-y divide-border-subtle">
        {integrations.map((item) => (
          <div
            key={item.id}
            className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5"
          >
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-lg border border-border-base bg-surface-subtle text-fg-base">
                <Plug className="h-4 w-4" strokeWidth={1.75} />
              </span>
              <div>
                <p className="font-medium text-fg-base">{item.name}</p>
                <p className="text-[12px] text-fg-subtle">
                  {item.category} · {item.detail}
                </p>
              </div>
            </div>
            <StatusBadge
              status={item.configured ? "active" : "draft"}
              label={item.configured ? "Configurado" : "Não configurado"}
            />
          </div>
        ))}
      </div>
    </ResourceCard>
  )
}
