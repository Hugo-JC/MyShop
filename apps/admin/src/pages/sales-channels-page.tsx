import { useQuery } from "@tanstack/react-query"
import { Store } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { ResourceCard } from "@/components/shared/resource-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { adminApi } from "@/lib/sdk"

export function SalesChannelsPage() {
  const { data: channels = [] } = useQuery({
    queryKey: ["sales-channels"],
    queryFn: () => adminApi.listSalesChannels(),
  })

  return (
    <div>
      <PageHeader
        title="Canais de venda"
        subtitle="Gerencie onde os seus produtos estão disponíveis para compra."
        icon={<Store className="h-4 w-4" strokeWidth={1.75} />}
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {channels.map((channel) => (
          <ResourceCard
            key={channel.id}
            title={channel.name}
            headerAction={
              <StatusBadge
                status={channel.is_disabled ? "inactive" : "active"}
                label={channel.is_disabled ? "Desativado" : "Ativo"}
              />
            }
          >
            <p className="text-[13px] text-fg-subtle">
              {channel.description || "Canal de vendas configurado no Medusa."}
            </p>
          </ResourceCard>
        ))}
      </div>
    </div>
  )
}
